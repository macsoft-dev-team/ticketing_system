const crypto = require("crypto");
const { prisma } = require("../lib/clients");
const { comparePassword } = require("../lib/hashPassword");
const { generateToken } = require("../lib/generateToken");

const SESSION_DURATION_MS = 24 * 60 * 60 * 1000; // Matches 1d JWT expiry

exports.login = async (req, res) => {
  const identifier = (req.body.phone || req.body.username || req.body.phoneNo || req.body.email || "").toString().trim();
  const password = req.body.password;
  const isMobile =
    !req.headers?.origin ||
    req.body.clientType === "mobile" ||
    req.headers?.["x-client-type"] === "mobile" ||
    req.path === "/auth/mobile/login";
  const io = req.io;

  try {
    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Username/phone number and password are required",
        error: "Username/phone number and password are required",
      });
    }

    // Find user by phone or name/username
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { phone: identifier },
          { name: identifier },
        ],
      },
      include: {
        organisation: true,
        serviceCenter: true,
        State: true,
        states: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: `Invalid username/phone number or password`,
        error: "Invalid credentials",
        errorCode: "USER_NOT_FOUND",
      });
    }

    // Compare the password with the hashed password in the database
    const isPasswordValid = await comparePassword(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid phone number or password",
        error: "Invalid credentials",
        errorCode: "INVALID_CREDENTIALS",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is inactive",
        error: "Account is inactive",
        errorCode: "USER_INACTIVE",
      });
    }

    const now = new Date();
    const tokenPayload = {
      id: user.id,
      userId: user.id,
      name: user.name,
      username: user.name || user.phone,
      phone: user.phone,
      role: user.role,
      orgCode: user.orgCode,
      centerCode: user.centerCode,
    };

    if (isMobile) {
      const sessionId = crypto.randomUUID();
      const sessionExpiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

      // Replace any previous mobile session so only one mobile session is active at a time
      await prisma.user.update({
        where: { id: user.id },
        data: {
          lastLogin: now,
          activeSessionToken: sessionId,
          activeSessionExpiresAt: sessionExpiresAt,
        },
      });

      tokenPayload.sessionId = sessionId;
      tokenPayload.clientType = "mobile";
    } else {
      await prisma.user.update({
        where: { id: user.id },
        data: { lastLogin: now },
      });
    }

    const token = await generateToken(tokenPayload);
    // Check if user has organization (exclude MACSOFT roles)
    const macsoftRoles = ["MACSOFT_ADMIN", "MACSOFT_HEAD", "MACSOFT_SUPPORT"];
    const needsOrganization =
      !user.orgCode && !user.organisation && !macsoftRoles.includes(user.role);

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.name || user.phone,
        phone: user.phone,
        role: user.role || "CUSTOMER_FIELD_ENGINEER",
        orgCode: user.orgCode || null,
        organisation: user.organisation?.name || user.orgCode || null,
        serviceCenter: user.serviceCenter?.name || user.centerCode || null,
        centerCode: user.centerCode || null,
        stateId: user.stateId || null,
        isActive: user.isActive,
      },
      needsOrganization,
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message || "Internal server error",
    });
  }
};

exports.logout = async (req, res) => {
  try {
    const userId = req.user?.id;
    const sessionId = req.user?.sessionId;
    const isMobileSession = req.user?.clientType === "mobile" || Boolean(sessionId);

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required",
        },
      });
    }

    // Only clear the mobile active session when called by a mobile session
    if (isMobileSession) {
      await prisma.user.updateMany({
        where: {
          id: userId,
          ...(sessionId ? { activeSessionToken: sessionId } : {}),
        },
        data: {
          activeSessionToken: null,
          activeSessionExpiresAt: null,
        },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    return res.status(500).json({ message: "Internal server error" });
  }
};
