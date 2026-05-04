import { useRef } from "react";
import { Camera, X } from "lucide-react";
import {
  MARKETPLACE_LIMITS,
  type MarketplaceImage,
  type MarketplaceImageWithUrl,
} from "@/services/marketplace";

export interface PendingImage {
  file: File;
  preview: string;
}

interface ListingImagePickerProps {
  existing: MarketplaceImageWithUrl[];
  pending: PendingImage[];
  onPickFiles: (files: FileList | null) => void;
  onRemovePending: (index: number) => void;
  onRemoveExisting: (image: MarketplaceImage) => void;
}

const ListingImagePicker = ({
  existing,
  pending,
  onPickFiles,
  onRemovePending,
  onRemoveExisting,
}: ListingImagePickerProps) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const total = existing.length + pending.length;
  const canAddMore = total < MARKETPLACE_LIMITS.maxImages;

  return (
    <div>
      <label className="text-sm font-medium block mb-2">
        Photos{" "}
        <span className="text-muted-foreground font-normal">
          ({total}/{MARKETPLACE_LIMITS.maxImages})
        </span>
      </label>
      <div className="grid grid-cols-3 gap-2">
        {existing.map((img) => (
          <div
            key={img.id}
            className="relative aspect-square bg-muted rounded-xl overflow-hidden border border-border"
          >
            {img.signed_url && (
              <img src={img.signed_url} alt="" className="w-full h-full object-cover" />
            )}
            <button
              type="button"
              onClick={() => onRemoveExisting(img)}
              className="absolute top-1 right-1 w-6 h-6 bg-background/90 rounded-full flex items-center justify-center"
              aria-label="Remove image"
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {pending.map((p, i) => (
          <div
            key={i}
            className="relative aspect-square bg-muted rounded-xl overflow-hidden border border-border"
          >
            <img src={p.preview} alt="" className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onRemovePending(i)}
              className="absolute top-1 right-1 w-6 h-6 bg-background/90 rounded-full flex items-center justify-center"
              aria-label="Remove image"
            >
              <X size={12} />
            </button>
          </div>
        ))}
        {canAddMore && (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="aspect-square rounded-xl border-2 border-dashed border-border bg-card flex flex-col items-center justify-center gap-1 text-muted-foreground active:scale-95 transition-transform"
          >
            <Camera size={20} />
            <span className="text-[10px] font-medium">Add</span>
          </button>
        )}
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => {
          onPickFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <p className="text-[10px] text-muted-foreground mt-2">
        JPG/PNG/WEBP, max 10 MB each. First photo is the cover.
      </p>
    </div>
  );
};

export default ListingImagePicker;
