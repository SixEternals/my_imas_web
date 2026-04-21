const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const rootDir = process.cwd();
const adminAuthFile = path.join(rootDir, ".admin-credentials.json");
const adminSessionCookie = "myweb_admin_session";
const sessionTtlMs = 7 * 24 * 60 * 60 * 1000;
const sessions = new Map();

const parseCookieHeader = (header) => {
  const source = String(header || "");
  const cookies = {};
  source.split(";").forEach((entry) => {
    const [key, ...rest] = entry.split("=");
    const name = String(key || "").trim();
    if (!name) {
      return;
    }
    cookies[name] = decodeURIComponent(rest.join("=").trim());
  });
  return cookies;
};

const loadAdminCredentials = async () => {
  try {
    const raw = await fs.readFile(adminAuthFile, "utf8");
    const parsed = JSON.parse(raw);
    const username = String(parsed.username || "").trim();
    const password = String(parsed.password || "").trim();
    if (!username || !password) {
      throw new Error("管理员账号文件缺少 username 或 password");
    }
    return { username, password };
  } catch (error) {
    if (error && error.code === "ENOENT") {
      throw new Error("未找到 .admin-credentials.json，请先在项目根目录创建管理员账号文件");
    }
    throw error;
  }
};

const pruneSessions = () => {
  const now = Date.now();
  Array.from(sessions.entries()).forEach(([token, session]) => {
    if (!session || session.expiresAt <= now) {
      sessions.delete(token);
    }
  });
};

const createSession = (username) => {
  pruneSessions();
  const token = crypto.randomBytes(24).toString("hex");
  const session = {
    username,
    expiresAt: Date.now() + sessionTtlMs
  };
  sessions.set(token, session);
  return { token, session };
};

const getSessionFromRequest = (req) => {
  pruneSessions();
  const cookies = parseCookieHeader(req && req.headers && req.headers.cookie);
  const token = cookies[adminSessionCookie];
  if (!token) {
    return null;
  }
  const session = sessions.get(token);
  if (!session) {
    return null;
  }
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  return { token, session };
};

const setSessionCookie = (res, token) => {
  res.setHeader(
    "Set-Cookie",
    `${adminSessionCookie}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(
      sessionTtlMs / 1000
    )}`
  );
};

const clearSessionCookie = (res) => {
  res.setHeader("Set-Cookie", `${adminSessionCookie}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
};

const requireAdmin = (req, res, next) => {
  const auth = getSessionFromRequest(req);
  if (!auth) {
    res.status(401).json({ ok: false, error: "需要管理员登录" });
    return;
  }
  req.adminSession = auth.session;
  req.adminToken = auth.token;
  next();
};

const setupAdminAuthRoutes = (app) => {
  app.get("/api/auth/status", async (req, res) => {
    try {
      const credentials = await loadAdminCredentials();
      const auth = getSessionFromRequest(req);
      res.json({
        ok: true,
        configured: true,
        authenticated: Boolean(auth),
        username: auth ? auth.session.username : "",
        configuredUsername: credentials.username
      });
    } catch (error) {
      res.json({
        ok: true,
        configured: false,
        authenticated: false,
        username: "",
        error: error.message
      });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const credentials = await loadAdminCredentials();
      const username = String((req.body && req.body.username) || "").trim();
      const password = String((req.body && req.body.password) || "").trim();

      if (username !== credentials.username || password !== credentials.password) {
        res.status(401).json({ ok: false, error: "账号或密码错误" });
        return;
      }

      const { token, session } = createSession(credentials.username);
      setSessionCookie(res, token);
      res.json({
        ok: true,
        authenticated: true,
        username: session.username
      });
    } catch (error) {
      res.status(400).json({ ok: false, error: error.message });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    const auth = getSessionFromRequest(req);
    if (auth) {
      sessions.delete(auth.token);
    }
    clearSessionCookie(res);
    res.json({ ok: true, authenticated: false });
  });
};

module.exports = {
  adminAuthFile,
  adminSessionCookie,
  loadAdminCredentials,
  requireAdmin,
  setupAdminAuthRoutes
};
