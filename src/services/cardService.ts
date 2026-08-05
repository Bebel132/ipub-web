import type { PrintJobResponse, PrintStatusResponse } from "../interfaces/ICardJob";
import api from "./api"

export const cardService = {
    getCard: async (id: string) => {
        const { data } = await api.get<Blob>(`/cards/${id}`, {
            responseType: "blob",
        });
        return data
    },

    print: async (list: string[]): Promise<PrintJobResponse> => {
        const payload = { ids: list }
        const { data } = await api.post<PrintJobResponse>(`/cards/print`, payload);
        return data
    },

    checkStatus: async (jobId: string): Promise<PrintStatusResponse> => {
        const { data } = await api.get<PrintStatusResponse>(`/cards/print/status/${jobId}`);
        return data
    },

    download: async (jobId: string): Promise<Blob> => {
        const { data } = await api.get<Blob>(`/cards/print/download/${jobId}`, {
            responseType: "blob",
        });
        return data
    }
}