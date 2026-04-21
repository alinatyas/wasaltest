import { supabase } from "@/lib/supabase";

export type PollStatus = "open" | "closed";

export interface Poll {
  id: string;
  wasal_id: string;
  created_by: string;
  question: string;
  status: PollStatus;
  closes_at: string | null;
  created_at: string;
}

export interface PollOption {
  id: string;
  poll_id: string;
  label: string;
  position: number;
}

export interface PollResultRow {
  option_id: string;
  label: string;
  position: number;
  vote_count: number;
}

interface PollResultRpcRow {
  option_id: string;
  option_label: string;
  option_pos: number;
  vote_count: number | string;
}

export interface PollWithOptions extends Poll {
  options: PollOption[];
  results: PollResultRow[];
  my_option_id: string | null;
  total_votes: number;
}

export const pollsService = {
  async listForWasal(wasalId: string, userId: string): Promise<PollWithOptions[]> {
    const { data: polls, error } = await supabase
      .from("polls")
      .select("*")
      .eq("wasal_id", wasalId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const list = (polls ?? []) as Poll[];
    if (list.length === 0) return [];

    const ids = list.map((p) => p.id);
    const [{ data: opts }, { data: myVotes }] = await Promise.all([
      supabase.from("poll_options").select("*").in("poll_id", ids),
      supabase
        .from("poll_votes")
        .select("poll_id, option_id")
        .in("poll_id", ids)
        .eq("user_id", userId),
    ]);

    const optionsByPoll = new Map<string, PollOption[]>();
    for (const o of (opts ?? []) as PollOption[]) {
      const arr = optionsByPoll.get(o.poll_id) ?? [];
      arr.push(o);
      optionsByPoll.set(o.poll_id, arr);
    }
    const myVoteByPoll = new Map<string, string>(
      ((myVotes ?? []) as { poll_id: string; option_id: string }[]).map((v) => [v.poll_id, v.option_id]),
    );

    // Per-poll results via RPC (admin-safe; aggregates only)
    const results = await Promise.all(
      list.map((p) =>
        supabase.rpc("get_poll_results", { _poll_id: p.id }).then(({ data, error: e }) => {
          if (e) return [] as PollResultRow[];
          return ((data ?? []) as PollResultRpcRow[]).map((r) => ({
            option_id: r.option_id,
            label: r.option_label,
            position: r.option_pos,
            vote_count: Number(r.vote_count),
          }));
        }),
      ),
    );

    return list.map((p, i) => {
      const sortedOpts = (optionsByPoll.get(p.id) ?? []).sort((a, b) => a.position - b.position);
      const r = results[i];
      const total = r.reduce((s, row) => s + row.vote_count, 0);
      return {
        ...p,
        options: sortedOpts,
        results: r,
        my_option_id: myVoteByPoll.get(p.id) ?? null,
        total_votes: total,
      };
    });
  },

  async create(input: {
    wasal_id: string;
    question: string;
    options: string[];
    closes_at?: string | null;
  }): Promise<string> {
    const { data, error } = await supabase.rpc("create_poll", {
      _wasal_id: input.wasal_id,
      _question: input.question,
      _options: input.options,
      _closes_at: input.closes_at ?? null,
    });
    if (error) throw error;
    return data as unknown as string;
  },

  async vote(pollId: string, optionId: string, userId: string): Promise<void> {
    const { error } = await supabase.from("poll_votes").insert({
      poll_id: pollId,
      option_id: optionId,
      user_id: userId,
    });
    if (error) throw error;
  },

  async close(pollId: string): Promise<void> {
    const { error } = await supabase.rpc("close_poll", { _poll_id: pollId });
    if (error) throw error;
  },
};
