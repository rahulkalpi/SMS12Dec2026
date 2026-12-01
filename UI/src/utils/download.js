import api from "../api/axios";

/** Download a study material file (the API needs the auth header, so fetch it as a blob). */
export async function downloadMaterial(material) {
  const res = await api.get(`/api/common/materials/${material.id}/download`, { responseType: "blob" });
  const url = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = url;
  a.download = material.file_name || "material";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
