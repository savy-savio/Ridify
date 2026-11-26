import { api } from "./http";
import type {
  ApplyJobFile,
  ApplyJobRequest,
  ApplyJobResponse,
  ChangeJobStatusResponse,
  DeleteJobResponse,
  JobApplicantsResponse,
  JobStatus,
  MyApplicationsResponse,
  MyJobsResponse,
  PostJobRequest,
  PostJobResponse,
  SingleApplicationResponse,
} from "./types";

const DOC_MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/** Turns a picked file into the object FormData needs on a phone */
const toDocFile = (file: ApplyJobFile, fallbackName: string) => {
  const name = file.name || file.uri.split("/").pop() || fallbackName;
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const type = file.mimeType || DOC_MIME[ext] || "application/octet-stream";
  return { uri: file.uri, name, type } as any;
};

export const jobApi = {
    postJob: (input: PostJobRequest) => {
    const form = new FormData();
    form.append("jobTitle", input.jobTitle.trim());
    form.append("aboutJob", input.aboutJob.trim());
    form.append("description", input.description.trim());
    form.append("qualification", input.qualification.trim());
    form.append("experience", input.experience.trim());
    if (input.image) {
      form.append("image", toDocFile(input.image, "job.jpg"));
    }
    return api.post<PostJobResponse>("/api/v1/job/postJob", form);
  },

  /** GET /api/v1/hr/allJobs: every job the signed-in HR posted */
  getMyJobs: () => api.get<MyJobsResponse>("/api/v1/hr/allJobs"),

     /** GET /api/v1/hr/allJobs: every job posted by employers (for people looking for work) */
  getAllJobs: () => api.get<MyJobsResponse>("/api/v1/hr/allJobs"),

  /** GET /api/v1/job/oneJob/{jobId}: one job */
  getOneJob: (jobId: string) =>
    api.get<PostJobResponse>(`/api/v1/hr/oneJob/${encodeURIComponent(jobId)}`),

  /** PATCH /api/v1/job/changeStatus/{jobId}  body: { status: "closed" } */
  changeStatus: (jobId: string, status: JobStatus) =>
    api.patch<ChangeJobStatusResponse>(
      `/api/v1/hr/changeStatus/${encodeURIComponent(jobId)}`,
      { status },
    ),

  /** POST /api/v1/job/applyJob/{jobId} (multipart, needs login) */
  applyJob: (jobId: string, input: ApplyJobRequest) => {
    const form = new FormData();
    form.append("fullname", input.fullname.trim());
    form.append("email", input.email.trim());
    // description is optional: only sent when filled in
    if (input.description?.trim()) {
      form.append("description", input.description.trim());
    }
    form.append("cv", toDocFile(input.cv, "cv.pdf"));
    form.append("coverLetter", toDocFile(input.coverLetter, "cover-letter.pdf"));
    return api.post<ApplyJobResponse>(
      `/api/v1/job/applyJob/${encodeURIComponent(jobId)}`,
      form,
    );
  },

  /** GET /api/v1/job/allJobsByApplicant: every application the signed-in user sent, newest first */
  getMyApplications: () =>
    api.get<MyApplicationsResponse>("/api/v1/job/allJobsByApplicant"),

  /**
   * "View applicants" uses GET /api/v1/hr/singleApplication/{id}.
   * The server answers with one application object; this wraps it (or a list,
   * if the server ever sends one) so the applicants screen always gets a list.
   */
  getJobApplicants: async (jobId: string): Promise<JobApplicantsResponse> => {
    const res = await api.get<{ message: string; data?: unknown }>(
      `/api/v1/hr/singleApplication/${encodeURIComponent(jobId)}`,
    );
    const list = (
      Array.isArray(res.data) ? res.data : res.data ? [res.data] : []
    ) as JobApplicantsResponse["data"];
    return { message: res.message, count: list.length, data: list };
  },

  /** GET /api/v1/hr/singleApplication/{applicationId}: one application (404 if the job is not yours) */
  getApplication: (applicationId: string) =>
    api.get<SingleApplicationResponse>(
      `/api/v1/hr/singleApplication/${encodeURIComponent(applicationId)}`,
    ),

  /** DELETE /api/v1/job/deleteJob/{jobId} */
  deleteJob: (jobId: string) =>
    api.delete<DeleteJobResponse>(
      `/api/v1/hr/deleteJob/${encodeURIComponent(jobId)}`,
    ),
};