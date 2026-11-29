function validateUserInput(identifier, identifierType) {
  if (!identifier || typeof identifier !== "string") {
    return { valid: false, message: "Identifier is required." };
  }

  const trimmed = identifier.trim();

  if (identifierType === "EMAIL") {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      return { valid: false, message: "Invalid email address format." };
    }
    return { valid: true, value: trimmed.toLowerCase() };
  }

  if (identifierType === "USERNAME") {
    const usernameRegex = /^[a-zA-Z0-9._-]{3,39}$/;
    if (!usernameRegex.test(trimmed)) {
      return {
        valid: false,
        message: "Username must be 3-39 characters (letters, numbers, ., _, -)."
      };
    }
    return { valid: true, value: trimmed };
  }

  return { valid: false, message: "identifierType must be EMAIL or USERNAME." };
}

module.exports = { validateUserInput };