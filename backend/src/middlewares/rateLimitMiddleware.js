export function limiteTentatives({ limite = 10, fenetreMs = 15 * 60 * 1000, message = "Trop de tentatives. Réessayez plus tard." } = {}) {
  const tentatives = new Map();
  let dernierNettoyage = 0;
  return (req, res, next) => {
    const maintenant = Date.now();
    if (maintenant - dernierNettoyage > fenetreMs) {
      for (const [ip, valeur] of tentatives) if (maintenant - valeur.debut >= fenetreMs) tentatives.delete(ip);
      dernierNettoyage = maintenant;
    }
    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const valeur = tentatives.get(ip);
    const courant = !valeur || maintenant - valeur.debut >= fenetreMs ? { debut: maintenant, total: 0 } : valeur;
    if (courant.total >= limite) {
      res.set("Retry-After", String(Math.ceil((fenetreMs - (maintenant - courant.debut)) / 1000)));
      return res.status(429).json({ success: false, message });
    }
    courant.total++;
    tentatives.set(ip, courant);
    return next();
  };
}
