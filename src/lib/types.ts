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

export interface SchoolPreview {
  matched: boolean;
  is_sandbox: boolean;
  school_name: string;
}

export interface Profile {
  user_id: string;
  school_id: number;
  full_name: string;
  is_verified: boolean;
  created_at: string;
}

export interface HelpRequest {
  id: number;
  school_id: number;
  requester_id: string;
  helper_id: string | null;
  title: string;
  description: string;
  rough_location: string;
  urgency: RequestUrgency;
  status: RequestStatus;
  expires_at: string;
  created_at: string;
  claimed_at: string | null;
  claim_expires_at: string | null;
  completed_at: string | null;
}

export interface RequestHandoffDetail {
  request_id: number;
  requester_id: string;
  meetup_note: string;
}

export interface RequestPin {
  request_id: number;
  requester_id: string;
  pin_code: string;
  failed_attempts: number;
  locked_until: string | null;
}

export interface Report {
  id: number;
  request_id: number;
  reporter_id: string;
  reason: string;
  created_at: string;
}
