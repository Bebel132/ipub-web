import type { AxiosInstance } from "axios";
import axios from "axios";

const GIST_ID = 'c695194f270beb73384b82b9efc7ee90';
const GIST_URL = `https://gist.githubusercontent.com/Bebel132/${GIST_ID}/raw/ipub-api.json`;

const createApiInstance = async (): Promise<AxiosInstance> => {
    return axios.create({
        baseURL: await fetch(`${GIST_URL}?t=${Date.now()}`).then(res => res.json()).then(data => data.api_url+"/api/"),
        //baseURL: "http://127.0.0.1:5002/api/"
    })
}

const api = await createApiInstance();
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("access_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (
            error.response?.status === 401 &&
            !error.config.url?.includes("/auth/login")
        ) {
            localStorage.removeItem("access_token");
            window.location.href = "/#/membro/login";
        }
        return Promise.reject(error);
    }
);

export default api;