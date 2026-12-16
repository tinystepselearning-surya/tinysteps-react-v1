export interface SchoolMediaAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
  placement: 'hero' | 'gallery' | 'leadership';
}
export function getApprovedSchoolMedia(campus: unknown): SchoolMediaAsset[];
