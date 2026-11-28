import jwt from "jsonwebtoken";

export function protegerRoute(req, res, next) {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Authentification requise.",
    });
  }

  const token = authorization.split(" ")[1];

  try {
    req.utilisateur = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Token invalide ou expiré.",
    });
  }
}

export function autoriserRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.utilisateur.role)) {
      return res.status(403).json({
        success: false,
        message: "Accès interdit.",
      });
    }

    next();
  };
}