const API_URL = import.meta.env.VITE_API_BASE_URL;

const request = async (url, method = "GET") => {
  const response = await fetch(`${API_URL}${url}`, {
    method,
    credentials: "include",
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
};

export const getEditorial = (id) => request(`/api/editorials/${id}`);
export const getAiExplanation = (id) =>
  request(`/api/editorials/${id}/ai-explanation`, "POST");