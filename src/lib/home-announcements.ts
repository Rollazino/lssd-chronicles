export type HomeAnnouncementPriority = "low" | "medium" | "high";
export type HomeAnnouncementStatus = "draft" | "pending" | "published" | "rejected";

export type HomeAnnouncement = {
  id: string;
  title: string;
  date: string;
  excerpt: string;
  content: string;
  author: string;
  priority: HomeAnnouncementPriority;
  image_paths: string[];
  status?: HomeAnnouncementStatus;
  view_count: number;
  published_at?: string | null;
  created_by?: string;
  created_at?: string;
};
