
import './style.css';

const API = 'http://localhost:3000/api';

interface Chambre {
    idCH: number;
    numero: string;
    type: string;
    prix: number;
    description: string;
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

let chambres: Chambre[] = [];


function securiser(texte: unknown): string {
    return String(texte ?? '').replace(
        /[&<>"']/g,
        caractere => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        })[caractere]!
    );
}

function normaliser(texte: unknown): string {
    return String(texte ?? '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
        .toLowerCase();
}

function dateLocale(): string {
    const maintenant = new Date();

    const annee = maintenant.getFullYear();
    const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
    const jour = String(maintenant.getDate()).padStart(2, '0');

    return `${annee}-${mois}-${jour}`;
}


// STRUCTURE PRINCIPALE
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
        <div class="hero-content">
            <p>BIENVENUE CHEZ TOUMAÏ PLACE</p>
            <h1>Votre confort,<br>notre priorité.</h1>
            <p>
                Découvrez nos chambres et réservez
                votre prochain séjour en toute simplicité.
            </p>
            <a class="cta" href="#chambres">
                Découvrir nos chambres
            </a>
        </div>
    </section>

    <section class="rooms" id="chambres">
        <h2>Nos catégories de chambres</h2>
        <p>
            Choisissez une catégorie pour voir les chambres disponibles.
        </p>

        <div class="room-list" id="room-list">
            Chargement des catégories...
        </div>

        <div id="chambres-categorie"></div>
    </section>

    <section class="booking" id="reservation" hidden>
        <h2>Finaliser votre réservation</h2>

        <p id="chambre-selectionnee"></p>

        <form id="booking-form">

            <input type="hidden" name="id_chambre" id="id-chambre">

            <label>Nom complet</label>
            <input type="text" name="nom"
                placeholder="Votre nom complet" required>

            <label>Adresse e-mail</label>
            <input type="email" name="email"
                placeholder="Votre adresse e-mail" required>

            <label>Téléphone</label>
            <input type="tel" name="telephone"
                placeholder="Votre numéro de téléphone">

            <label>Date d'arrivée</label>
            <input type="date" name="date_arrivee"
                id="date-arrivee" required>

            <label>Date de départ</label>
            <input type="date" name="date_depart"
                id="date-depart" required>

            <label>Nombre de personnes</label>
            <input type="number" name="nombre_personnes"
                min="1" value="1" required>

            <label>Mode de paiement</label>
            <select name="mode_paiement" required>
                <option value="">Choisir un mode de paiement</option>
                <option value="especes">Espèces</option>
                <option value="airtel_money">Airtel Money</option>
                <option value="moov_money">Moov Money</option>
                <option value="carte_bancaire">Carte bancaire</option>
            </select>

            <button type="submit" id="bouton-reservation">
                Confirmer ma réservation
            </button>
        </form>

        <p id="message"></p>
    </section>
<section id="mes-reservations">
    <h2>Mes réservations</h2>

    <p>
        Saisissez votre adresse e-mail pour retrouver
        toutes vos réservations.
    </p>

    <form id="recherche-reservation">
        <label for="email-recherche">Adresse e-mail</label>

        <input
            type="email"
            id="email-recherche"
            name="email"
            placeholder="Votre adresse e-mail"
            required
        >

        <button type="submit">
            Afficher mes réservations
        </button>
    </form>

    <div id="resultat-reservation"></div>
</section>

</main>

<footer id="contact">
    <p>© 2026 TOUMAÏ PLACE - Système de réservation d'hôtel</p>
</footer>
`;

// ÉLÉMENTS HTML
const liste =
    document.querySelector<HTMLDivElement>('#room-list')!;

const chambresCategorie =
    document.querySelector<HTMLDivElement>('#chambres-categorie')!;

const formulaire =
    document.querySelector<HTMLFormElement>('#booking-form')!;

const sectionReservation =
    document.querySelector<HTMLElement>('#reservation')!;

const message =
    document.querySelector<HTMLParagraphElement>('#message')!;

const boutonReservation =
    document.querySelector<HTMLButtonElement>('#bouton-reservation')!;

const dateArrivee =
    document.querySelector<HTMLInputElement>('#date-arrivee')!;

const dateDepart =
    document.querySelector<HTMLInputElement>('#date-depart')!;







// GESTION DES DATES
dateArrivee.min = dateLocale();
dateDepart.min = dateLocale();

dateArrivee.addEventListener('change', () => {
    dateDepart.min = dateArrivee.value;

    if (dateDepart.value && dateDepart.value <= dateArrivee.value) {
        dateDepart.value = '';
    }
});

// CATÉGORIES
const categories = [
    {
        nom: 'Standard',
        prix: '25 000',
        image: '/images/st.jpeg',
        description: 'Chambre confortable et simple'
    },
    {
        nom: 'Deluxe',
        prix: '40 000',
        image: '/images/delux.jpeg',
        description: 'Chambre élégante et confortable'
    },
    {
        nom: 'Premium',
        prix: '65 000',
        image: '/images/pree.jpeg',
        description: 'Suite haut de gamme'
    }
];

// RECONNAÎTRE LA CATÉGORIE
function appartientCategorie(
    chambre: Chambre,
    categorie: string
): boolean {
    const type = normaliser(chambre.type);
    const nom = normaliser(categorie);

    return type.includes(nom);
}

// CHARGER LES CATÉGORIES
async function chargerChambres(): Promise<void> {
    try {
        const reponse = await fetch(`${API}/chambres`);

        if (!reponse.ok) {
            throw new Error('Impossible de récupérer les chambres.');
        }

        const donnees: unknown = await reponse.json();

        if (!Array.isArray(donnees)) {
            throw new Error('Réponse incorrecte du serveur.');
        }

        chambres = donnees as Chambre[];

        liste.innerHTML = categories.map(categorie => {
            const nombre = chambres.filter(chambre =>
                appartientCategorie(chambre, categorie.nom)
            ).length;

            const disponibles = chambres.filter(chambre =>
                appartientCategorie(chambre, categorie.nom) &&
                normaliser(chambre.disponibilite) === 'disponible'
            ).length;

            return `
                <article class="category-card">

                    <div class="category-image">
                        <img
                            src="${categorie.image}"
                            alt="Chambres ${categorie.nom}"
                        >
                    </div>

                    <h3>Chambres ${categorie.nom}</h3>

                    <p>${categorie.description}</p>

                    <strong>${categorie.prix} FCFA / nuit</strong>

                    <p>${disponibles} chambre(s) disponible(s)</p>

                    <p>${nombre} chambre(s) au total</p>

                    <button
                        type="button"
                        class="voir-categorie"
                        data-categorie="${categorie.nom}"
                    >
                        Voir les chambres
                    </button>

                </article>
            `;
        }).join('');

        // Si une catégorie était déjà ouverte, la réafficher à jour.
        const categorieOuverte =
            chambresCategorie.dataset.categorie;

        if (categorieOuverte) {
            afficherChambresCategorie(categorieOuverte);
        }

    } catch (erreur) {
        console.error(erreur);
        liste.innerHTML =
            '<p>Impossible de charger les catégories. Vérifiez le serveur.</p>';
    }
}

// AFFICHER LES CHAMBRES D'UNE CATÉGORIE
function afficherChambresCategorie(nomCategorie: string): void {
    const chambresFiltrees = chambres.filter(chambre =>
        appartientCategorie(chambre, nomCategorie)
    );

    chambresCategorie.dataset.categorie = nomCategorie;

    if (chambresFiltrees.length === 0) {
        chambresCategorie.innerHTML = `
            <h2>Chambres ${securiser(nomCategorie)}</h2>
            <p>Aucune chambre enregistrée dans cette catégorie.</p>
        `;
        return;
    }

    chambresCategorie.innerHTML = `
        <h2>Chambres ${securiser(nomCategorie)}</h2>

        <p>Sélectionnez une chambre disponible.</p>

        <div class="room-list">
            ${chambresFiltrees.map(chambre => {
                const disponible =
                    normaliser(chambre.disponibilite) === 'disponible';

                return `
                    <article class="room">

                        <h3>
                            Chambre ${securiser(chambre.type)}
                        </h3>

                        <p>Numéro : ${securiser(chambre.numero)}</p>

                        <p>${securiser(chambre.description)}</p>

                        <strong>
                            ${securiser(chambre.prix)} FCFA / nuit
                        </strong>

                        <p>
                            Disponibilité :
                            ${disponible ? 'Disponible' : 'Indisponible'}
                        </p>

                        <button
                            type="button"
                            class="choisir-chambre"
                            data-id="${Number(chambre.idCH)}"
                            ${disponible ? '' : 'disabled'}
                        >
                            ${disponible ? 'Réserver cette chambre' : 'Indisponible'}
                        </button>

                    </article>
                `;
            }).join('')}
        </div>
    `;
}

// CLICS SUR LES CATÉGORIES ET LES CHAMBRES
document.addEventListener('click', event => {
    const cible = event.target as HTMLElement;

    const boutonCategorie =
        cible.closest<HTMLButtonElement>('.voir-categorie');

    if (boutonCategorie) {
        const nomCategorie =
            boutonCategorie.dataset.categorie || '';

        afficherChambresCategorie(nomCategorie);

        chambresCategorie.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });

        return;
    }

    const boutonChambre =
        cible.closest<HTMLButtonElement>('.choisir-chambre');

    if (!boutonChambre || boutonChambre.disabled) return;

    const id = Number(boutonChambre.dataset.id);

    const chambre = chambres.find(c => c.idCH === id);

    if (!chambre ||
        normaliser(chambre.disponibilite) !== 'disponible') {
        return;
    }

    document.querySelector<HTMLInputElement>('#id-chambre')!.value =
        String(chambre.idCH);

    document.querySelector<HTMLParagraphElement>(
        '#chambre-selectionnee'
    )!.textContent =
        `Chambre ${chambre.type} - N° ${chambre.numero} - ${chambre.prix} FCFA / nuit`;

    message.textContent = '';

    sectionReservation.hidden = false;

    sectionReservation.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
});

// ENREGISTRER UNE RÉSERVATION
formulaire.addEventListener('submit', async event => {
    event.preventDefault();

    message.style.color = 'red';
    message.textContent = '';

    const donnees = new FormData(formulaire);

    const reservation = {
        nom: String(donnees.get('nom') || '').trim(),
        email: String(donnees.get('email') || '').trim(),
        telephone: String(donnees.get('telephone') || '').trim(),
        id_chambre: Number(donnees.get('id_chambre')),
        date_arrivee: String(donnees.get('date_arrivee') || ''),
        date_depart: String(donnees.get('date_depart') || ''),
        nombre_personnes: Number(donnees.get('nombre_personnes') || 1),
        mode_paiement: String(donnees.get('mode_paiement') || '')
    };

    if (!reservation.id_chambre) {
        message.textContent = 'Veuillez choisir une chambre.';
        return;
    }

    if (
        reservation.date_arrivee < dateLocale() ||
        reservation.date_depart <= reservation.date_arrivee
    ) {
        message.textContent = 'Veuillez vérifier les dates.';
        return;
    }

    boutonReservation.disabled = true;
    boutonReservation.textContent = 'Enregistrement...';

    try {
        const reponse = await fetch(`${API}/reservations`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(reservation)
        });

        const resultat = await reponse.json();

        if (!reponse.ok) {
            throw new Error(
                resultat.message || 'Erreur lors de la réservation.'
            );
        }

        const reference =
            resultat.reservation?.id_reservation;

        const montant =
            resultat.reservation?.montant_total;

        message.style.color = 'green';

        message.textContent =
            `Réservation enregistrée ! Votre référence est ${reference}. ` +
            `Montant total : ${montant} FCFA. ` +
            `Conservez cette référence pour retrouver votre réservation.`;

        formulaire.reset();

        document.querySelector<HTMLInputElement>(
            '#id-chambre'
        )!.value = '';

        dateArrivee.min = dateLocale();
        dateDepart.min = dateLocale();

        await chargerChambres();

    } catch (erreur) {
        message.style.color = 'red';

        message.textContent =
            erreur instanceof Error
                ? erreur.message
                : 'Erreur lors de la réservation.';

        console.error(erreur);

    } finally {
        boutonReservation.disabled = false;
        boutonReservation.textContent = 'Confirmer ma réservation';
    }
});

interface ReservationClient {
    id_reservation: number;
    nom_client: string;
    email: string;
    telephone: string;
   
    type_chambre: string;
    date_arrivee: string;
    date_depart: string;
    nombre_personnes: number;
    montant_total: number;
    statut: string;
}

let emailClientReservations = '';

const rechercheForm = document.querySelector<HTMLFormElement>(
    '#recherche-reservation'
);

const resultatReservations = document.querySelector<HTMLDivElement>(
    '#resultat-reservation'
);

function afficherMesReservations(reservations: ReservationClient[]) {
    if (!resultatReservations) return;

    if (reservations.length === 0) {
        resultatReservations.innerHTML = `
            <p class="erreur-reservation">
                Aucune réservation trouvée pour cette adresse e-mail.
            </p>
        `;
        return;
    }

    resultatReservations.innerHTML = reservations.map(r => {
        const dateArrivee = new Date(r.date_arrivee).toLocaleDateString('fr-FR');
        const dateDepart = new Date(r.date_depart).toLocaleDateString('fr-FR');

        const peutAnnuler = ['en_attente', 'confirmee'].includes(
            String(r.statut).toLowerCase()
        );

        return `
            <article class="reservation-client">
                <h3>Réservation N° ${r.id_reservation}</h3>

                <p><strong>Chambre :</strong> ${r.numero_chambre}</p>
                <p><strong>Type :</strong> ${r.type_chambre}</p>
                <p><strong>Arrivée :</strong> ${dateArrivee}</p>
                <p><strong>Départ :</strong> ${dateDepart}</p>
                <p><strong>Personnes :</strong> ${r.nombre_personnes}</p>
                <p><strong>Montant :</strong>
                    ${Number(r.montant_total).toLocaleString('fr-FR')} FCFA
                </p>
                <p><strong>Statut :</strong> ${r.statut}</p>

                ${
                    peutAnnuler
                    ? `<button
                        type="button"
                        class="btn-annuler"
                        data-reference="${r.id_reservation}">
                        Annuler cette réservation
                    </button>`
                    : ''
                }
            </article>
        `;
    }).join('');
}

async function chargerMesReservations(email: string) {
    if (!resultatReservations) return;

    resultatReservations.innerHTML = '<p>Chargement...</p>';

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

        if (!reponse.ok || !resultat.success) {
            throw new Error(resultat.message || 'Erreur de consultation.');
        }

        afficherMesReservations(resultat.reservations);

    } catch (erreur) {
        resultatReservations.innerHTML = `
            <p class="erreur-reservation">
                ${erreur instanceof Error ? erreur.message : 'Une erreur est survenue.'}
            </p>
        `;
    }
}

rechercheForm?.addEventListener('submit', async (event) => {
    event.preventDefault();

    const champEmail = document.querySelector<HTMLInputElement>(
        '#email-recherche'
    );

    const email = champEmail?.value.trim();

    if (!email) return;

    emailClientReservations = email;

    await chargerMesReservations(emailClientReservations);
});

resultatReservations?.addEventListener('click', async (event) => {
    const cible = event.target as HTMLElement;
    const bouton = cible.closest<HTMLButtonElement>('.btn-annuler');

    if (!bouton) return;

    const reference = Number(bouton.dataset.reference);

    if (!reference || !emailClientReservations) return;

    const confirmation = confirm(
        `Voulez-vous vraiment annuler la réservation N° ${reference} ?`
    );

    if (!confirmation) return;

    bouton.disabled = true;
    bouton.textContent = 'Annulation...';

    try {
        const reponse = await fetch(
            `${API}/reservations/annuler`,
            {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    reference,
                    email: emailClientReservations
                })
            }
        );

        const resultat = await reponse.json();

        if (!reponse.ok || !resultat.success) {
            throw new Error(resultat.message || 'Impossible d’annuler.');
        }

        alert('Votre réservation a été annulée.');

        await chargerMesReservations(emailClientReservations);

    } catch (erreur) {
        alert(
            erreur instanceof Error
                ? erreur.message
                : 'Une erreur est survenue.'
        );

        bouton.disabled = false;
        bouton.textContent = 'Annuler cette réservation';
    }
});
// DÉMARRAGE
chargerChambres();
