/**
 * Minimal i18n helper za backend.
 * Frontend šalje Accept-Language header ("me" ili "en").
 * Koristi se u svim kontrolerima i servisima za poruke korisniku.
 */

type Lang = "me" | "en";

const messages = {
  // Auth
  "auth.userNotFound": {
    me: "Korisnik nije pronađen.",
    en: "User not found.",
  },
  "auth.invalidCredentials": {
    me: "Pogrešno korisničko ime ili lozinka.",
    en: "Invalid username or password.",
  },
  "auth.loginError": {
    me: "Greška pri prijavi. Pokušajte ponovo.",
    en: "Login error. Please try again.",
  },
  "auth.tokenRequired": {
    me: "Token za pristup je obavezan.",
    en: "Access token required.",
  },
  "auth.invalidToken": {
    me: "Nevažeći token.",
    en: "Invalid token.",
  },
  "auth.tokenExpired": {
    me: "Token je istekao. Prijavite se ponovo.",
    en: "Token expired. Please log in again.",
  },
  "auth.noUserId": {
    me: "Nevažeći token: nema ID korisnika.",
    en: "Invalid token: no user ID.",
  },
  "auth.userInactive": {
    me: "Korisnik nije pronađen ili je deaktiviran.",
    en: "User not found or inactive.",
  },
  "auth.adminRequired": {
    me: "Pristup dozvoljen samo administratorima.",
    en: "Admin access required.",
  },

  // General
  "general.serverError": {
    me: "Došlo je do greške na serveru. Pokušajte ponovo.",
    en: "Server error. Please try again.",
  },
  "general.notFound": {
    me: "Traženi resurs nije pronađen.",
    en: "The requested resource was not found.",
  },
  "general.missingFields": {
    me: "Nedostaju obavezna polja.",
    en: "Missing required fields.",
  },
  "general.invalidId": {
    me: "Neispravan ID.",
    en: "Invalid ID.",
  },

  // Users
  "user.notFound": {
    me: "Korisnik nije pronađen.",
    en: "User not found.",
  },
  "user.emailExists": {
    me: "Korisnik sa ovim emailom već postoji.",
    en: "A user with this email already exists.",
  },
  "user.usernameExists": {
    me: "Ovo korisničko ime je zauzeto.",
    en: "This username is already taken.",
  },

  // Theses
  "thesis.notFound": {
    me: "Rad nije pronađen.",
    en: "Thesis not found.",
  },
  "thesis.invalidYear": {
    me: "Godina mora biti između 1900 i 2100.",
    en: "Year must be between 1900 and 2100.",
  },
  "thesis.missingFields": {
    me: "Obavezna polja nisu popunjena (ime, prezime, naslov, jezik naslova, tip, ključne riječi, mentor).",
    en: "Required fields are missing (first name, last name, title, title language, type, keywords, mentor).",
  },
  "thesis.created": {
    me: "Rad je uspješno dodat.",
    en: "Thesis successfully added.",
  },
  "thesis.updated": {
    me: "Rad je uspješno ažuriran.",
    en: "Thesis successfully updated.",
  },
  "thesis.deleted": {
    me: "Rad je uspješno obrisan.",
    en: "Thesis successfully deleted.",
  },
  "thesis.forbidden": {
    me: "Nemate pravo da obrišete ovaj rad.",
    en: "You do not have permission to delete this thesis.",
  },
  "thesis.adminOnly": {
    me: "Samo administrator može uređivati radove.",
    en: "Only an admin can edit theses.",
  },
  "thesis.csvNoFile": {
    me: "CSV fajl nije poslat.",
    en: "No CSV file was uploaded.",
  },
  "thesis.csvSuccess": {
    me: "CSV uspješno importovan.",
    en: "CSV imported successfully.",
  },
  "thesis.pdfSuccess": {
    me: "PDF uspješno otpremljen.",
    en: "PDF uploaded successfully.",
  },
  "thesis.zipSuccess": {
    me: "ZIP uspješno otpremljen.",
    en: "ZIP uploaded successfully.",
  },
  "thesis.invalidType": {
    me: "Neispravan tip studija.",
    en: "Invalid study type.",
  },
  "thesis.pdfOnly": {
    me: "Dozvoljeni su samo PDF fajlovi.",
    en: "Only PDF files are allowed.",
  },
  "thesis.zipOnly": {
    me: "Dozvoljeni su samo ZIP fajlovi.",
    en: "Only ZIP files are allowed.",
  },

  // Messages
  "message.notFound": {
    me: "Poruka nije pronađena.",
    en: "Message not found.",
  },
  "message.missingFields": {
    me: "Nedostaju obavezna polja (primalac, naslov, sadržaj).",
    en: "Missing required fields (receiver, subject, content).",
  },

  // Enroll
  "enroll.missingFields": {
    me: "Ime, prezime, email i godina upisa su obavezni.",
    en: "First name, last name, email and enrollment year are required.",
  },
  "enroll.invalidEmail": {
    me: "Nevažeća email adresa.",
    en: "Invalid email address.",
  },
  "enroll.invalidYear": {
    me: "Neispravna godina upisa.",
    en: "Invalid enrollment year.",
  },
  "enroll.emailExists": {
    me: "Korisnik sa ovim emailom već postoji.",
    en: "A user with this email already exists.",
  },
  "enroll.emailConfigError": {
    me: "Email konfiguracija nije ispravna.",
    en: "Email configuration is invalid.",
  },
  "enroll.error": {
    me: "Došlo je do greške. Pokušajte ponovo.",
    en: "An error occurred. Please try again.",
  },
} as const;

export type MessageKey = keyof typeof messages;

/**
 * Provjerava da li je string validan i18n ključ.
 */
export function isMessageKey(key: string): key is MessageKey {
  return key in messages;
}

/**
 * Detektuje jezik iz Accept-Language headera.
 * Podržava: "me", "en". Default je "me".
 */
export function detectLang(acceptLanguage?: string): Lang {
  if (!acceptLanguage) return "me";
  const lang = acceptLanguage.toLowerCase().split(",")[0].trim();
  if (lang.startsWith("en")) return "en";
  return "me";
}

/**
 * Vraća prevedenu poruku za dati ključ i jezik.
 */
export function msg(key: MessageKey, lang: Lang = "me"): string {
  return messages[key][lang];
}
