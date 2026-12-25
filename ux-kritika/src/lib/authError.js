export function getAuthErrorMessage(error) {
  const message = String(error?.message ?? '').toLowerCase()

  if (
    message.includes('failed to fetch') ||
    message.includes('network') ||
    message.includes('fetch')
  ) {
    return 'Veza sa serverom nije dostupna. Proverite internet i pokušajte ponovo.'
  }

  if (message.includes('invalid login credentials') || message.includes('invalid credentials')) {
    return 'Pogrešan imejl ili lozinka. Proverite podatke i pokušajte ponovo.'
  }

  if (
    message.includes('already registered') ||
    message.includes('already exists') ||
    message.includes('user exists')
  ) {
    return 'Ovaj imejl je već zauzet. Prijavite se ili unesite drugi imejl.'
  }

  if (message.includes('password') && (message.includes('short') || message.includes('at least'))) {
    return 'Lozinka mora imati najmanje 8 znakova.'
  }

  if (message.includes('email not confirmed')) {
    return 'Potvrdite imejl adresu preko poruke koju smo vam poslali.'
  }

  return 'Došlo je do greške. Pokušajte ponovo.'
}
