# Padel παρέα

Κλήρωση ζευγαριών, σκορ, κατάταξη και MVP. Όλοι βλέπουν, γράφει μόνο ένας λογαριασμός.

## Στήσιμο (μία φορά)

**1. Firebase project.** Στο [console.firebase.google.com](https://console.firebase.google.com) φτιάξε νέο project (δωρεάν πλάνο Spark, χωρίς Analytics).

**2. Βάση.** Άνοιξε το *Firestore Database* → *Create database* → περιοχή στην Ευρώπη (π.χ. `europe-west`) → *production mode*.

**3. Ο λογαριασμός σου.**
- *Authentication* → *Get started* → *Sign-in method* → ενεργοποίησε *Email/Password*.
- *Users* → *Add user* → το email σου και έναν δυνατό κωδικό.
- Αντίγραψε το **User UID** που εμφανίζεται.
- *Firestore Database* → *Rules*: επικόλλησε το περιεχόμενο του `firestore.rules`, βάλε το UID στη θέση του `ΒΑΛΕ_ΕΔΩ_ΤΟ_UID` και πάτα *Publish*.

**4. Στοιχεία σύνδεσης.** *Project settings* → *Your apps* → εικονίδιο Web `</>` → δώσε ένα όνομα. Αντίγραψε τα `apiKey`, `authDomain`, `projectId` και `appId` στο `firebase-config.js`. Δεν είναι μυστικά: την προστασία την κάνουν οι κανόνες του βήματος 3.

**5. GitHub Pages.** Ανέβασε όλα τα αρχεία σε ένα repository. *Settings* → *Pages* → *Deploy from a branch* → `main`, `/ (root)`. Σε λίγα λεπτά εμφανίζεται εκεί το link.

**6. Πρώτη σύνδεση.** Άνοιξε το link, πάτα *Σύνδεση* και μπες με τον λογαριασμό του βήματος 3. Η βασική λίστα παικτών μπαίνει αυτόματα στη βάση.

Στείλε το ίδιο link στην παρέα. Δεν χρειάζονται λογαριασμό.

## Καλό να ξέρεις

- Όποιος έχει το link βλέπει ονόματα και αποτελέσματα. Κανείς άλλος δεν μπορεί να τα αλλάξει.
- Αγώνας που δεν έφτασε στα 5 (π.χ. 4-3) μετράει. Ισόπαλα και σκορ πάνω από 5 δεν μετράνε.
- Στα ζευγάρια μετράνε μόνο βραδιές πριν από την ημερομηνία της κλήρωσης. Οι ισοβαθμίες λύνονται τυχαία.
- Για δοκιμή στον υπολογιστή χρειάζεται τοπικός server (`python3 -m http.server`), όχι διπλό κλικ στο `index.html`.

## Τεστ

```bash
node --test tests/logic.test.mjs
```
