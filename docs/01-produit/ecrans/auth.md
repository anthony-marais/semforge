# Écran — Auth, onboarding, invitation

Inscription, vérification du courriel, connexion, passkey, 2FA, mot de passe oublié. Lockup Semforge. Après connexion : onboarding qui crée l’organisation, génère `tenantId`, ouvre le tenant.

Invitation : lien 7 jours, même e-mail. Hors atelier, `RESEND_API_KEY` est obligatoire. En atelier, le lien s’écrit dans le journal si la clé manque.

**Preuve** : inscription → organisation → tenant `active`.

**Dehors** : Google OAuth, captcha marketing.
