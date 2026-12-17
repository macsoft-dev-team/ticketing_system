const jwt = require("jsonwebtoken");
const { prisma } = require("../lib/clients");
const { JWT_SECRET } = process.env;

const authenticate = async (req, res, next) => {
  if (req.path === "/auth/login" || req.path === "/auth/mobile/login") return next();

  const token = req.headers.authorization?.split(" ")[1]; 
  if (!token)
    return res
      .status(401)
      .json({ message: "Access denied. No token provided." });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (decoded.clientType === "mobile") {
      const user = await prisma.user.findUnique({
        where: { id: decoded.id },
        select: {
          activeSessionToken: true,
          activeSessionExpiresAt: true,
        },
      });

      if (
        !user ||
        !decoded.sessionId ||
        user.activeSessionToken !== decoded.sessionId ||
        !user.activeSessionExpiresAt ||
        user.activeSessionExpiresAt <= new Date()
      ) {
        return res.status(401).json({
          success: false,
          error: {
            code: "SESSION_EXPIRED",
            message: "Session is invalid or has been logged out. Please login again.",
          },
        });
      }
    }

    req.user = decoded;  
    next();
  } catch (err) {
    return res.status(403).json({ message: "Invalid or expired token." });
  }
};

module.exports = authenticate;
