import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { installStoragePolyfill } from "./lib/storage.js";

installStoragePolyfill();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
