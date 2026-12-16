export type AreaType = "hall" | "hostel" | "off_campus";
export type RequestUrgency = "urgent" | "today" | "flexible";
export type RequestStatus = "open" | "claimed" | "completed" | "cancelled";

export interface School {
  id: number;
  name: string;
  is_sandbox: boolean;
  created_at: string;
}

export interface SchoolDomain {
  domain: string;
  school_id: number;
}

export interface Area {
  id: number;
  school_id: number;
  name: string;
  area_type: AreaType;
  created_at: string;
}

export interface Profile {
  user_id: string;
  school_id: number;
  area_id: number;
  full_name: string;
  is_verified: boolean;
  created_at: string;
}

export interface HelpRequest {
  id: number;
  school_id: number;
  area_id: number;
  requester_id: string;
  helper_id: string | null;
  title: string;
  description: string;
  urgency: RequestUrgency;
  status: RequestStatus;
  expires_at: string;
  created_at: string;
  claimed_at: string | null;
  claim_expires_at: string | null;
  completed_at: string | null;
}
