import { HashRouter } from "react-router"
import AppRoutes from "./routes"
import { Toaster } from "react-hot-toast"
import { useEffect } from "react";

function App() {
  useEffect(() => {
    document.getElementById("startup-loading")?.remove();
  }, []);

  return (
    <HashRouter>
      <Toaster position="top-center" />
      <AppRoutes />
    </HashRouter>
  )
}

export default App
