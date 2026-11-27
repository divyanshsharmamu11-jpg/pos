const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const apiRoutes = require("./routes/api");

const app = express();
app.use(cors());
app.use(express.json());

const POS_USER = process.env.POS_USER || "admin";
const POS_PASS = process.env.POS_PASS || "";
if (POS_PASS) {
  app.use((req, res, next) => {
    const auth = req.headers.authorization || "";
    const [scheme, encoded] = auth.split(" ");
    if (scheme === "Basic" && encoded) {
      const decoded = Buffer.from(encoded, "base64").toString("utf8");
      const sep = decoded.indexOf(":");
      const user = sep >= 0 ? decoded.slice(0, sep) : "";
      const pass = sep >= 0 ? decoded.slice(sep + 1) : "";
      if (user === POS_USER && pass === POS_PASS) return next();
    }
    res.setHeader("WWW-Authenticate", "Basic realm=\"Clothing POS\"");
    return res.status(401).send("Authentication required");
  });
}

app.use("/api", apiRoutes);

const frontendDist = path.join(__dirname, "../../frontend/dist");
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (req, res) => {
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`POS Server running on port ${PORT}`));
