-- Migration 0003 — Add zone fields to wasals to support map-based zone creation.
--
-- Phase 1 stores a circle: { type: 'circle', center: {lat,lng}, radius_meters }.
-- Phase 2 (future) can store a polygon: { type: 'polygon', coordinates: [[[lng,lat], ...]] }.
-- The shape is jsonb so we won't need to migrate again when polygons land.

alter table public.wasals
  add column if not exists radius_meters integer,
  add column if not exists zone_data jsonb;

comment on column public.wasals.radius_meters is
  'Coverage radius in meters for the Wasal''s circular zone (Phase 1). Future polygon support lives in zone_data.';
comment on column public.wasals.zone_data is
  'Discriminated zone payload. Phase 1: { type:"circle", center:{lat,lng}, radius_meters }. Phase 2: { type:"polygon", coordinates:[...] }.';

-- Index for future radius-based filtering (cheap, supports null entries).
create index if not exists wasals_center_idx on public.wasals (center_lat, center_lng);
