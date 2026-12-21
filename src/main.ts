import './style.css';

const API = '/api';

// Correspond exactement aux colonnes de la table chambres dans Railway.
interface Chambre {
    idCH: number;
    numero: string;
    type: string;
    description: string;
    prix: number;
    disponibilite: string;
}

interface ReservationClient {
    id_reservation: number;
    nom_client: string;
    email: string;
    telephone: string;
    numero_chambre: string;
    type_chambre: string;
    date_arrivee: string;
    date_depart: string;
    nombre_personnes: number;
    montant_total: number;
    statut: string;
}

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
    throw new Error('Élément #app introuvable.');
}

app.innerHTML = `
<header class="navbar">
    <h2>🏨 TOUMAÏ PLACE</h2>
    <nav>
        <a href="#accueil">Accueil</a>
        <a href="#chambres">Nos chambres</a>
        <a href="#reservation">Réservation</a>
        <a href="#mes-reservations">Mes réservations</a>
        <a href="#contact">Contact</a>
    </nav>
</header>

<main>
    <section class="hero" id="accueil">
        <p>BIENVENUE CHEZ TOUMAÏ PLACE</p>
        <h1>Votre confort, notre priorité.</h1>
        <p>Découvrez nos chambres et réservez votre prochain séjour.</p>
        <a class="btn" href="#chambres">Découvrir nos chambres</a>
    </section>

    <section class="chambres-section" id="chambres">
        <h2>Nos chambres</h2>
        <p>Choisissez la chambre qui correspond à vos besoins.</p>
        <div id="liste-chambres" class="chambres-container">
            <p>Chargement des chambres...</p>
        </div>
    </section>

    <section id="reservation" class="reservation-section" hidden>
        <h2>Réserver une chambre</h2>
        <p id="chambre-selectionnee"></p>

        <form id="form-reservation">
            <input type="hidden" id="id_chambre" name="id_chambre">

            <label for="nom">Nom complet</label>
            <input type="text" id="nom" name="nom" required>

            <label for="email">Adresse e-mail</label>
            <input type="email" id="email" name="email" required>

            <label for="telephone">Téléphone</label>
            <input type="tel" id="telephone" name="telephone" required>

            <label for="date_arrivee">Date d'arrivée</label>
            <input type="date" id="date_arrivee" name="date_arrivee" required>

            <label for="date_depart">Date de départ</label>
            <input type="date" id="date_depart" name="date_depart" required>

            <label for="nombre_personnes">Nombre de personnes</label>
            <input type="number" id="nombre_personnes"
                   name="nombre_personnes" min="1" value="1" required>

            <button type="submit" id="btn-reserver">
                Confirmer la réservation
            </button>
        </form>

        <p id="message-reservation" role="status"></p>
    </section>

    <section id="mes-reservations" class="mes-reservations-section">
        <h2>Mes réservations</h2>
        <p>Retrouvez vos réservations avec votre adresse e-mail.</p>

        <form id="form-recherche-reservations">
            <label for="email-recherche">Votre adresse e-mail</label>
            <input type="email" id="email-recherche"
                   placeholder="exemple@email.com" required>
            <button type="submit">Consulter mes réservations</button>
        </form>

        <div id="liste-reservations"></div>
        <p id="message-recherche" role="status"></p>
    </section>
</main>

<footer id="contact">
    <h2>TOUMAÏ PLACE</h2>
    <p>Votre confort, notre priorité.</p>
    <p>Contact : N'Djamena, Tchad</p>
    <p>© ${new Date().getFullYear()} TOUMAÏ PLACE - Tous droits réservés.</p>
</footer>
`;

const element = <T extends HTMLElement>(id: string): T => {
    const result = document.getElementById(id);

    if (!result) {
        throw new Error(`Élément introuvable : ${id}`);
    }

    return result as T;
};

const listeChambres = element<HTMLDivElement>('liste-chambres');
const formulaireReservation =
    element<HTMLFormElement>('form-reservation');
const sectionReservation = element<HTMLElement>('reservation');

const messageReservation =
    element<HTMLParagraphElement>('message-reservation');

const listeReservations =
    element<HTMLDivElement>('liste-reservations');

const messageRecherche =
    element<HTMLParagraphElement>('message-recherche');

const dateArrivee = element<HTMLInputElement>('date_arrivee');
const dateDepart = element<HTMLInputElement>('date_depart');

const aujourdHui = new Date().toISOString().split('T')[0];

dateArrivee.min = aujourdHui;
dateDepart.min = aujourdHui;

dateArrivee.addEventListener('change', () => {
    dateDepart.min = dateArrivee.value || aujourdHui;

    if (dateDepart.value && dateDepart.value <= dateArrivee.value) {
        dateDepart.value = '';
    }
});

function afficherMessage(
    cible: HTMLElement,
    message: string,
    erreur = false
): void {
    cible.textContent = message;
    cible.style.color = erreur ? '#c0392b' : '#16803c';
}

function formaterMontant(montant: number): string {
    return new Intl.NumberFormat('fr-FR').format(montant) + ' FCFA';
}

// CHARGEMENT DES CHAMBRES
async function chargerChambres(): Promise<void> {
    listeChambres.innerHTML = '<p>Chargement des chambres...</p>';

    try {
        const reponse = await fetch(`${API}/chambres`);

        if (!reponse.ok) {
            throw new Error('Impossible de récupérer les chambres.');
        }

        const chambres: Chambre[] = await reponse.json();

        if (!Array.isArray(chambres) || chambres.length === 0) {
            listeChambres.innerHTML =
                '<p>Aucune chambre disponible.</p>';
            return;
        }

        listeChambres.innerHTML = '';

        chambres.forEach((chambre) => {
            const carte = document.createElement('article');
            carte.className = 'chambre-card';

            let image = '/images/st.jpeg';

            const type = String(chambre.type || '').toLowerCase();

            if (type.includes('delux')) {
                image = '/images/delux.jpeg';
            } else if (
                type.includes('premium') ||
                type.includes('présidentiel') ||
                type.includes('presidentiel')
            ) {
                image = '/images/pree.jpeg';
            }

            const disponible =
                String(chambre.disponibilite).toLowerCase() ===
                'disponible';

            carte.innerHTML = `
                <img src="${image}" alt="Chambre ${chambre.type}">
                <div class="chambre-info">
                    <h3>${chambre.type}</h3>
                    <p>${chambre.description || ''}</p>
                    <p>
                        <strong>Numéro :</strong>
                        ${chambre.numero}
                    </p>
                    <p>
                        <strong>Prix :</strong>
                        ${formaterMontant(Number(chambre.prix))} / nuit
                    </p>
                    <p>
                        <strong>Disponibilité :</strong>
                        ${disponible ? 'Disponible' : 'Indisponible'}
                    </p>
                    <button class="btn-reserver"
                        ${disponible ? '' : 'disabled'}>
                        Réserver cette chambre
                    </button>
                </div>
            `;

            const bouton =
                carte.querySelector<HTMLButtonElement>('.btn-reserver');

            bouton?.addEventListener('click', () => {
                element<HTMLInputElement>('id_chambre').value =
                    String(chambre.idCH);

                element<HTMLParagraphElement>(
                    'chambre-selectionnee'
                ).textContent =
                    `Chambre sélectionnée : ${chambre.type} - ${chambre.numero}`;

                sectionReservation.hidden = false;

                sectionReservation.scrollIntoView({
                    behavior: 'smooth'
                });
            });

            listeChambres.appendChild(carte);
        });

    } catch (erreur) {
        console.error('Erreur chargement chambres :', erreur);

        listeChambres.innerHTML =
            '<p>Erreur lors du chargement des chambres. Réessayez plus tard.</p>';
    }
}

// ENREGISTREMENT D'UNE RÉSERVATION
formulaireReservation.addEventListener('submit', async (event) => {
    event.preventDefault();

    const bouton = element<HTMLButtonElement>('btn-reserver');

    const idChambre =
        element<HTMLInputElement>('id_chambre').value;

    const arrivee = dateArrivee.value;
    const depart = dateDepart.value;

    if (!idChambre) {
        afficherMessage(
            messageReservation,
            'Veuillez sélectionner une chambre.',
            true
        );
        return;
    }

    if (arrivee < aujourdHui || depart <= arrivee) {
        afficherMessage(
            messageReservation,
            'Veuillez vérifier les dates de votre séjour.',
            true
        );
        return;
    }

    const donnees = {
        id_chambre: Number(idChambre),
        nom: element<HTMLInputElement>('nom').value.trim(),
        email: element<HTMLInputElement>('email').value.trim(),
        telephone: element<HTMLInputElement>('telephone').value.trim(),
        date_arrivee: arrivee,
        date_depart: depart,
        nombre_personnes: Number(
            element<HTMLInputElement>('nombre_personnes').value
        )
    };

    bouton.disabled = true;
    bouton.textContent = 'Enregistrement...';

    try {
        const reponse = await fetch(`${API}/reservations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(donnees)
        });

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.message || 'La réservation a échoué.'
            );
        }

        afficherMessage(
            messageReservation,
            `Réservation enregistrée avec succès. Référence : ${
                resultat.id_reservation ?? resultat.reference ?? ''
            }`
        );

        formulaireReservation.reset();
        sectionReservation.hidden = true;

        await chargerChambres();

    } catch (erreur) {
        afficherMessage(
            messageReservation,
            erreur instanceof Error
                ? erreur.message
                : 'Une erreur est survenue.',
            true
        );
    } finally {
        bouton.disabled = false;
        bouton.textContent = 'Confirmer la réservation';
    }
});

formulaireReservation.addEventListener('reset', () => {
    element<HTMLInputElement>('id_chambre').value = '';
});

// CONSULTATION DES RÉSERVATIONS
element<HTMLFormElement>(
    'form-recherche-reservations'
).addEventListener('submit', async (event) => {
    event.preventDefault();

    const email =
        element<HTMLInputElement>('email-recherche').value.trim();

    messageRecherche.textContent = 'Recherche en cours...';
    listeReservations.innerHTML = '';

    try {
        const reponse = await fetch(
            `${API}/reservations/mes-reservations`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            }
        );

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.message || 'Recherche impossible.'
            );
        }

        const reservations: ReservationClient[] =
            Array.isArray(resultat)
                ? resultat
                : resultat.reservations || [];

        if (!reservations.length) {
            afficherMessage(
                messageRecherche,
                'Aucune réservation trouvée.',
                true
            );
            return;
        }

        messageRecherche.textContent = '';

        reservations.forEach((reservation) => {
            const carte = document.createElement('article');
            carte.className = 'reservation-card';

            carte.innerHTML = `
                <h3>Réservation #${reservation.id_reservation}</h3>
                <p><strong>Chambre :</strong> ${reservation.numero_chambre}</p>
                <p><strong>Type :</strong> ${reservation.type_chambre}</p>
                <p><strong>Arrivée :</strong> ${reservation.date_arrivee}</p>
                <p><strong>Départ :</strong> ${reservation.date_depart}</p>
                <p><strong>Personnes :</strong> ${reservation.nombre_personnes}</p>
                <p><strong>Montant :</strong> ${formaterMontant(Number(reservation.montant_total))}</p>
                <p><strong>Statut :</strong> ${reservation.statut}</p>
                <button class="btn-annuler">
                    Annuler la réservation
                </button>
            `;

            const boutonAnnuler =
                carte.querySelector<HTMLButtonElement>('.btn-annuler');

            boutonAnnuler?.addEventListener('click', async () => {
                const confirmation = window.confirm(
                    'Voulez-vous vraiment annuler cette réservation ?'
                );

                if (!confirmation) return;

                boutonAnnuler.disabled = true;

                try {
                    const annulation = await fetch(
                        `${API}/reservations/annuler`,
                        {
                            method: 'PATCH',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                id_reservation:
                                    reservation.id_reservation,
                                email
                            })
                        }
                    );

                    const resultatAnnulation =
                        await annulation.json();

                    if (!annulation.ok) {
                        throw new Error(
                            resultatAnnulation.message ||
                            'Impossible d’annuler cette réservation.'
                        );
                    }

                    afficherMessage(
                        messageRecherche,
                        'Réservation annulée avec succès.'
                    );

                    element<HTMLFormElement>(
                        'form-recherche-reservations'
                    ).requestSubmit();

                    await chargerChambres();

                } catch (erreur) {
                    afficherMessage(
                        messageRecherche,
                        erreur instanceof Error
                            ? erreur.message
                            : 'Erreur lors de l’annulation.',
                        true
                    );

                    boutonAnnuler.disabled = false;
                }
            });

            listeReservations.appendChild(carte);
        });

    } catch (erreur) {
        afficherMessage(
            messageRecherche,
            erreur instanceof Error
                ? erreur.message
                : 'Erreur lors de la recherche.',
            true
        );
    }
});

// LANCEMENT DE L'APPLICATION
chargerChambres();import './style.css';

const API = '/api';

interface Chambre {
    id_chambre: number;
    numero_chambre: string;
    type_chambre: string;
    description: string;
    prix: number;
    disponibilite: string;
}

interface ReservationClient {
    id_reservation: number;
    nom_client: string;
    email: string;
    telephone: string;
    numero_chambre: string;
    type_chambre: string;
    date_arrivee: string;
    date_depart: string;
    nombre_personnes: number;
    montant_total: number;
    statut: string;
}

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
    throw new Error('Élément #app introuvable.');
}

app.innerHTML = `
<header class="navbar">
    <h2>🏨 TOUMAÏ PLACE</h2>
    <nav>
        <a href="#accueil">Accueil</a>
        <a href="#chambres">Nos chambres</a>
        <a href="#reservation">Réservation</a>
        <a href="#mes-reservations">Mes réservations</a>
        <a href="#contact">Contact</a>
    </nav>
</header>

<main>
    <section class="hero" id="accueil">
        <p>BIENVENUE CHEZ TOUMAÏ PLACE</p>
        <h1>Votre confort, notre priorité.</h1>
        <p>Découvrez nos chambres et réservez votre prochain séjour.</p>
        <a class="btn" href="#chambres">Découvrir nos chambres</a>
    </section>

    <section class="chambres-section" id="chambres">
        <h2>Nos chambres</h2>
        <p>Choisissez la chambre qui correspond à vos besoins.</p>
        <div id="liste-chambres" class="chambres-container">
            <p>Chargement des chambres...</p>
        </div>
    </section>

    <section id="reservation" class="reservation-section" hidden>
        <h2>Réserver une chambre</h2>
        <p id="chambre-selectionnee"></p>

        <form id="form-reservation">
            <input type="hidden" id="id_chambre" name="id_chambre">

            <label for="nom">Nom complet</label>
            <input type="text" id="nom" name="nom" required>

            <label for="email">Adresse e-mail</label>
            <input type="email" id="email" name="email" required>

            <label for="telephone">Téléphone</label>
            <input type="tel" id="telephone" name="telephone" required>

            <label for="date_arrivee">Date d'arrivée</label>
            <input type="date" id="date_arrivee" name="date_arrivee" required>

            <label for="date_depart">Date de départ</label>
            <input type="date" id="date_depart" name="date_depart" required>

            <label for="nombre_personnes">Nombre de personnes</label>
            <input type="number" id="nombre_personnes"
                   name="nombre_personnes" min="1" value="1" required>

            <button type="submit" id="btn-reserver">
                Confirmer la réservation
            </button>
        </form>

        <p id="message-reservation" role="status"></p>
    </section>

    <section id="mes-reservations" class="mes-reservations-section">
        <h2>Mes réservations</h2>
        <p>Retrouvez vos réservations avec votre adresse e-mail.</p>

        <form id="form-recherche-reservations">
            <label for="email-recherche">Votre adresse e-mail</label>
            <input type="email" id="email-recherche"
                   placeholder="exemple@email.com" required>
            <button type="submit">Consulter mes réservations</button>
        </form>

        <div id="liste-reservations"></div>
        <p id="message-recherche" role="status"></p>
    </section>
</main>

<footer id="contact">
    <h2>TOUMAÏ PLACE</h2>
    <p>Votre confort, notre priorité.</p>
    <p>Contact : N'Djamena, Tchad</p>
    <p>© ${new Date().getFullYear()} TOUMAÏ PLACE - Tous droits réservés.</p>
</footer>
`;

const element = <T extends HTMLElement>(id: string): T => {
    const result = document.getElementById(id);
    if (!result) {
        throw new Error(`Élément introuvable : ${id}`);
    }
    return result as T;
};

const listeChambres = element<HTMLDivElement>('liste-chambres');
const formulaireReservation = element<HTMLFormElement>('form-reservation');
const sectionReservation = element<HTMLElement>('reservation');
const messageReservation = element<HTMLParagraphElement>('message-reservation');
const listeReservations = element<HTMLDivElement>('liste-reservations');
const messageRecherche = element<HTMLParagraphElement>('message-recherche');

const dateArrivee = element<HTMLInputElement>('date_arrivee');
const dateDepart = element<HTMLInputElement>('date_depart');

const aujourdHui = new Date().toISOString().split('T')[0];
dateArrivee.min = aujourdHui;
dateDepart.min = aujourdHui;

dateArrivee.addEventListener('change', () => {
    dateDepart.min = dateArrivee.value || aujourdHui;

    if (dateDepart.value && dateDepart.value <= dateArrivee.value) {
        dateDepart.value = '';
    }
});

function afficherMessage(
    cible: HTMLElement,
    message: string,
    erreur = false
) {
    cible.textContent = message;
    cible.style.color = erreur ? '#c0392b' : '#16803c';
}

function formaterMontant(montant: number): string {
    return new Intl.NumberFormat('fr-FR').format(montant) + ' FCFA';
}

async function chargerChambres(): Promise<void> {
    listeChambres.innerHTML = '<p>Chargement des chambres...</p>';

    try {
        const reponse = await fetch(`${API}/chambres`);

        if (!reponse.ok) {
            throw new Error('Impossible de récupérer les chambres.');
        }

        const chambres: Chambre[] = await reponse.json();

        if (!chambres.length) {
            listeChambres.innerHTML = '<p>Aucune chambre disponible.</p>';
            return;
        }

        listeChambres.innerHTML = '';

        chambres.forEach((chambre) => {
            const carte = document.createElement('article');
            carte.className = 'chambre-card';

            let image = '/images/st.jpeg';

            const type = chambre.type_chambre.toLowerCase();

            if (type.includes('delux') || type.includes('deluxe')) {
                image = '/images/delux.jpeg';
            } else if (
                type.includes('premium') ||
                type.includes('présidentiel') ||
                type.includes('presidentiel')
            ) {
                image = '/images/pree.jpeg';
            }

            const disponible =
                chambre.disponibilite.toLowerCase() === 'disponible';

            carte.innerHTML = `
                <img src="${image}" alt="Chambre ${chambre.type_chambre}">
                <div class="chambre-info">
                    <h3>${chambre.type_chambre}</h3>
                    <p>${chambre.description || ''}</p>
                    <p><strong>Numéro :</strong> ${chambre.numero_chambre}</p>
                    <p><strong>Prix :</strong> ${formaterMontant(Number(chambre.prix))} / nuit</p>
                    <p><strong>Disponibilité :</strong>
                        ${disponible ? 'Disponible' : 'Indisponible'}
                    </p>
                    <button class="btn-reserver"
                        ${disponible ? '' : 'disabled'}>
                        Réserver cette chambre
                    </button>
                </div>
            `;

            const bouton = carte.querySelector<HTMLButtonElement>(
                '.btn-reserver'
            );

            bouton?.addEventListener('click', () => {
                element<HTMLInputElement>('id_chambre').value =
                    String(chambre.id_chambre);

                element<HTMLParagraphElement>(
                    'chambre-selectionnee'
                ).textContent =
                    `Chambre sélectionnée : ${chambre.type_chambre} - ${chambre.numero_chambre}`;

                sectionReservation.hidden = false;
                sectionReservation.scrollIntoView({
                    behavior: 'smooth'
                });
            });

            listeChambres.appendChild(carte);
        });

    } catch (erreur) {
        console.error(erreur);
        listeChambres.innerHTML =
            '<p>Erreur lors du chargement des chambres. Réessayez plus tard.</p>';
    }
}

formulaireReservation.addEventListener('submit', async (event) => {
    event.preventDefault();

    const bouton = element<HTMLButtonElement>('btn-reserver');

    const idChambre = element<HTMLInputElement>('id_chambre').value;
    const arrivee = dateArrivee.value;
    const depart = dateDepart.value;

    if (!idChambre) {
        afficherMessage(
            messageReservation,
            'Veuillez sélectionner une chambre.',
            true
        );
        return;
    }

    if (arrivee < aujourdHui || depart <= arrivee) {
        afficherMessage(
            messageReservation,
            'Veuillez vérifier les dates de votre séjour.',
            true
        );
        return;
    }

    const donnees = {
        id_chambre: Number(idChambre),
        nom: element<HTMLInputElement>('nom').value.trim(),
        email: element<HTMLInputElement>('email').value.trim(),
        telephone: element<HTMLInputElement>('telephone').value.trim(),
        date_arrivee: arrivee,
        date_depart: depart,
        nombre_personnes: Number(
            element<HTMLInputElement>('nombre_personnes').value
        )
    };

    bouton.disabled = true;
    bouton.textContent = 'Enregistrement...';

    try {
        const reponse = await fetch(`${API}/reservations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(donnees)
        });

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.message || 'La réservation a échoué.'
            );
        }

        afficherMessage(
            messageReservation,
            `Réservation enregistrée avec succès. Référence : ${
                resultat.id_reservation ?? resultat.reference ?? ''
            }`
        );

        formulaireReservation.reset();
        sectionReservation.hidden = true;

        await chargerChambres();

    } catch (erreur) {
        afficherMessage(
            messageReservation,
            erreur instanceof Error
                ? erreur.message
                : 'Une erreur est survenue.',
            true
        );
    } finally {
        bouton.disabled = false;
        bouton.textContent = 'Confirmer la réservation';
    }
});

formulaireReservation.addEventListener('reset', () => {
    element<HTMLInputElement>('id_chambre').value = '';
});

element<HTMLFormElement>(
    'form-recherche-reservations'
).addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = element<HTMLInputElement>('email-recherche')
        .value.trim();

    messageRecherche.textContent = 'Recherche en cours...';
    listeReservations.innerHTML = '';

    try {
        const reponse = await fetch(
            `${API}/reservations/mes-reservations`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ email })
            }
        );

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.message || 'Recherche impossible.'
            );
        }

        const reservations: ReservationClient[] =
            Array.isArray(resultat)
                ? resultat
                : resultat.reservations || [];

        if (!reservations.length) {
            afficherMessage(
                messageRecherche,
                'Aucune réservation trouvée.',
                true
            );
            return;
        }

        messageRecherche.textContent = '';

        reservations.forEach((reservation) => {
            const carte = document.createElement('article');
            carte.className = 'reservation-card';

            carte.innerHTML = `
                <h3>Réservation #${reservation.id_reservation}</h3>
                <p><strong>Chambre :</strong> ${reservation.numero_chambre}</p>
                <p><strong>Type :</strong> ${reservation.type_chambre}</p>
                <p><strong>Arrivée :</strong> ${reservation.date_arrivee}</p>
                <p><strong>Départ :</strong> ${reservation.date_depart}</p>
                <p><strong>Personnes :</strong> ${reservation.nombre_personnes}</p>
                <p><strong>Montant :</strong> ${formaterMontant(Number(reservation.montant_total))}</p>
                <p><strong>Statut :</strong> ${reservation.statut}</p>
                <button class="btn-annuler">Annuler la réservation</button>
            `;

            const boutonAnnuler =
                carte.querySelector<HTMLButtonElement>('.btn-annuler');

            boutonAnnuler?.addEventListener('click', async () => {
                const confirmation = window.confirm(
                    'Voulez-vous vraiment annuler cette réservation ?'
                );

                if (!confirmation) return;

                boutonAnnuler.disabled = true;

                try {
                    const annulation = await fetch(
                        `${API}/reservations/annuler`,
                        {
                            method: 'PATCH',
                            headers: {
                                'Content-Type': 'application/json'
                            },
                            body: JSON.stringify({
                                id_reservation: reservation.id_reservation,
                                email
                            })
                        }
                    );

                    const resultatAnnulation = await annulation.json();

                    if (!annulation.ok) {
                        throw new Error(
                            resultatAnnulation.message ||
                            'Impossible d’annuler cette réservation.'
                        );
                    }

                    afficherMessage(
                        messageRecherche,
                        'Réservation annulée avec succès.'
                    );

                    element<HTMLFormElement>(
                        'form-recherche-reservations'
                    ).requestSubmit();

                    await chargerChambres();

                } catch (erreur) {
                    afficherMessage(
                        messageRecherche,
                        erreur instanceof Error
                            ? erreur.message
                            : 'Erreur lors de l’annulation.',
                        true
                    );
                    boutonAnnuler.disabled = false;
                }
            });

            listeReservations.appendChild(carte);
        });

    } catch (erreur) {
        afficherMessage(
            messageRecherche,
            erreur instanceof Error
                ? erreur.message
                : 'Erreur lors de la recherche.',
            true
        );
    }
});

chargerChambres();
