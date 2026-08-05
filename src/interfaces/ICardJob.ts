export interface PrintJobResponse {
    job_id: string;
    status: string;
    message: string;
    check_status_url: string;
    download_url: string;
}

export interface PrintStatusResponse {
    job_id: string;
    status: "processing" | "ready" | "error";
    created_at: string;
    progress?: number;
    download_url?: string;
    error?: string;
}