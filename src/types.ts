export interface Demographics {
  major_gender: string;
  gender_pct: number;
  age_ranges: string[];
}

export interface CreatorMetrics {
  follower_count: number;
  total_gmv_30d: number;
  avg_views_30d: number;
  engagement_rate: number;
  gpm: number;
  demographics: Demographics;
}

export interface Creator {
  username: string;
  bio: string;
  content_style_tags: string[];
  projected_score: number;
  metrics: CreatorMetrics;
}

export interface BrandProfile {
  id: string;
  industries: string[];
  target_audience: {
    gender: string;
    age_ranges: string[];
  };
  gmv: number;
}

export interface RankedCreator {
  username: string;
  bio: string;
  content_style_tags: string[];
  projected_score: number;
  metrics: CreatorMetrics;
  scores: {
    semantic_score: number;
    projected_score: number;
    final_score: number;
  };
}