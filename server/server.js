import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import db from './database.js';
import path from 'node:path';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Chemins des fichiers
const dossierDist = path.join(process.cwd(), 'dist');
const dossierImages = path.join(process.cwd(), 'public', 'images');

// ==========================================
// CONFIGURATION GENERALE
// ==========================================

app.use(cors());
app.use(express.json());

app.use(express.static(dossierDist));
app.use('/images', express.static(dossierImages));

// ==========================================
// PAGE D'ACCUEIL
// ==========================================

app.get('/', (req, res) => {
    res.sendFile(path.join(dossierDist, 'index.html'), (error) => {
        if (error) {
            console.error('Erreur affichage du site :', error);
            res.status(500).send('Le site est momentanément indisponible.');
        }
    });
});

// ==========================================
// TEST DE CONNEXION MYSQL
// ==========================================

app.get('/api/test-db', async (req, res) => {
    try {
        const [resultat] = await db.query('SELECT 1 AS connexion');

        return res.json({
            success: true,
            message: 'Connexion MySQL réussie !',
            resultat
        });
    } catch (error) {
        console.error('Erreur MySQL :', error);

        return res.status(500).json({
            success: false,
            message: 'Erreur de connexion à MySQL.'
        });
    }
});

// ==========================================
// RECUPERER LES CHAMBRES
// ==========================================

app.get('/api/chambres', async (req, res) => {
    try {
        const [chambres] = await db.query(
            `SELECT idCH, numero, type, description, prix, disponibilite
             FROM chambres
             ORDER BY idCH ASC`
        );

        return res.json(chambres);
    } catch (error) {
        console.error('Erreur chambres :', error);

        return res.status(500).json({
            success: false,
            message: 'Impossible de récupérer les chambres.'
        });
    }
});

// ==========================================
// CREER UNE RESERVATION ET SON PAIEMENT
// ==========================================

app.post('/api/reservations', async (req, res) => {
    const {
        nom,
        email,
        telephone,
        id_chambre,
        date_arrivee,
        date_depart,
        nombre_personnes,
    
    } = req.body;
const mode_paiement='paiement_arrivee';
    let connexion;
    let transactionActive = false;

    try {
        // 1. Vérification des champs obligatoires
        if (
            !nom ||
            !email ||
            !id_chambre ||
            !date_arrivee ||
            !date_depart ||
            !mode_paiement
        ) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez remplir tous les champs obligatoires.'
            });
        }

        const nomClient = String(nom).trim();
        const emailClient = String(email).trim();
        const telephoneClient = telephone
            ? String(telephone).trim()
            : null;

        if (
            !nomClient ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailClient)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Nom ou adresse e-mail invalide.'
            });
        }

        // 2. Vérifier le mode de paiement
        const modesAutorises = [
            'especes',
            'airtel_money',
            'moov_money',
            'carte_bancaire',
            'paiement_arrivee'
        ];

        if (!modesAutorises.includes(mode_paiement)) {
            return res.status(400).json({
                success: false,
                message: 'Mode de paiement invalide.'
            });
        }

        // 3. Vérifier les dates
        const dateValide = (date) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            !Number.isNaN(Date.parse(date)) &&
            new Date(`${date}T00:00:00.000Z`)
                .toISOString().slice(0, 10) === date;

        if (
            !dateValide(date_arrivee) ||
            !dateValide(date_depart) ||
            date_depart <= date_arrivee
        ) {
            return res.status(400).json({
                success: false,
                message: 'Les dates de réservation sont invalides.'
            });
        }

        // 4. Vérifier le nombre de personnes
        const personnes = Number(nombre_personnes || 1);

        if (!Number.isInteger(personnes) || personnes < 1) {
            return res.status(400).json({
                success: false,
                message: 'Le nombre de personnes est invalide.'
            });
        }

        // 5. Vérifier l'identifiant de la chambre
        const idChambre = Number(id_chambre);

        if (!Number.isSafeInteger(idChambre) || idChambre < 1) {
            return res.status(400).json({
                success: false,
                message: 'Identifiant de chambre invalide.'
            });
        }

        // 6. Calculer le nombre de nuits
        const arrivee = new Date(`${date_arrivee}T00:00:00.000Z`);
        const depart = new Date(`${date_depart}T00:00:00.000Z`);

        const nombreNuits = Math.round(
            (depart.getTime() - arrivee.getTime()) / 86400000
        );

        // 7. Ouvrir une connexion et démarrer la transaction
        connexion = await db.getConnection();

        await connexion.beginTransaction();
        transactionActive = true;

        // 8. Verrouiller et récupérer la chambre
        const [chambres] = await connexion.execute(
            `SELECT idCH, numero, type, prix, disponibilite
             FROM chambres
             WHERE idCH = ?
             FOR UPDATE`,
            [idChambre]
        );

        if (chambres.length === 0) {
            throw new Error('Cette chambre n’existe pas.');
        }

        const chambre = chambres[0];

        if (chambre.disponibilite !== 'disponible') {
            throw new Error('Cette chambre est actuellement indisponible.');
        }

        // 9. Vérifier les chevauchements de réservation
        const [reservationsExistantes] = await connexion.execute(
            `SELECT id_reservation
             FROM reservations
             WHERE idCH = ?
             AND statut <> 'annulee'
             AND date_arrivee < ?
             AND date_depart > ?
             LIMIT 1`,
            [idChambre, date_depart, date_arrivee]
        );

        if (reservationsExistantes.length > 0) {
            throw new Error(
                'Cette chambre est déjà réservée pour ces dates.'
            );
        }

        // 10. Rechercher le client par son adresse e-mail
        const [clients] = await connexion.execute(
            `SELECT idC
             FROM clients
             WHERE LOWER(TRIM(email)) = LOWER(TRIM(?))
             LIMIT 1`,
            [emailClient]
        );

        let idClient;

        if (clients.length > 0) {
            idClient = clients[0].idC;

            await connexion.execute(
                `UPDATE clients
                 SET nom = ?, telephone = ?
                 WHERE idC = ?`,
                [nomClient, telephoneClient, idClient]
            );
        } else {
            const [nouveauClient] = await connexion.execute(
                `INSERT INTO clients
                 (nom, email, telephone)
                 VALUES (?, ?, ?)`,
                [nomClient, emailClient, telephoneClient]
            );

            idClient = nouveauClient.insertId;
        }

        // 11. Calculer le montant total
        const prixChambre = Number(chambre.prix);

        if (!Number.isFinite(prixChambre) || prixChambre < 0) {
            throw new Error('Le prix de la chambre est invalide.');
        }

        const montantTotal = Number(
            (nombreNuits * prixChambre).toFixed(2)
        );

        // 12. Enregistrer la réservation
        const [reservation] = await connexion.execute(
            `INSERT INTO reservations
             (idC, idCH, date_arrivee, date_depart,
              nombre_personnes, montant_total, statut)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                idClient,
                chambre.idCH,
                date_arrivee,
                date_depart,
                personnes,
                montantTotal,
                'en_attente'
            ]
        );

        const idReservation = reservation.insertId;

        // 13. Déterminer le statut du paiement
        const paiementSurPlace = [
            'especes',
            'paiement_arrivee'
        ].includes(mode_paiement);

        const statutPaiement = paiementSurPlace
            ? 'a_payer_sur_place'
            : 'en_attente';

        // 14. Enregistrer le paiement
        const [paiement] = await connexion.execute(
            `INSERT INTO paiements
             (id_reservation, montant, mode_paiement, statut)
             VALUES (?, ?, ?, ?)`,
            [
                idReservation,
                montantTotal,
                mode_paiement,
                statutPaiement
            ]
        );

        // 15. Valider la transaction
        await connexion.commit();
        transactionActive = false;

        return res.status(201).json({
            success: true,
            message: 'Votre réservation a été enregistrée avec succès !',

            id_reservation: idReservation,

            reservation: {
                id_reservation: idReservation,
                nom: nomClient,
                email: emailClient,
                chambre: chambre.type,
                numero_chambre: chambre.numero,
                date_arrivee,
                date_depart,
                nombre_personnes: personnes,
                nombre_nuits: nombreNuits,
                montant_total: montantTotal,
                statut: 'en_attente'
            },

            paiement: {
                id_paiement: paiement.insertId,
                mode_paiement,
                montant: montantTotal,
                statut: statutPaiement
            }
        });

    } catch (error) {
        if (connexion && transactionActive) {
            try {
                await connexion.rollback();
            } catch (rollbackError) {
                console.error('Erreur rollback :', rollbackError);
            }
        }

        console.error('ERREUR RESERVATION / PAIEMENT :', error);

        const message = error instanceof Error
            ? error.message
            : 'Une erreur est survenue pendant la réservation.';

        const conflits = [
            'Cette chambre n’existe pas.',
            'Cette chambre est actuellement indisponible.',
            'Cette chambre est déjà réservée pour ces dates.'
        ];

        return res.status(
            conflits.includes(message) ? 409 : 500
        ).json({
            success: false,
            message
        });

    } finally {
        if (connexion) {
            connexion.release();
        }
    }
});

// ==========================================
// MES RESERVATIONS : RECHERCHE PAR EMAIL
// LES RESERVATIONS ANNULEES SONT MASQUEES
// ==========================================

app.post('/api/reservations/mes-reservations', async (req, res) => {
    try {
        const email = String(req.body.email || '').trim();

        if (!email) {
            return res.status(400).json({
                success: false,
                message: 'Veuillez saisir votre adresse e-mail.'
            });
        }

        const [reservations] = await db.execute(
            `SELECT
                r.id_reservation,
                c.nom AS nom_client,
                c.email,
                c.telephone,
                ch.numero AS numero_chambre,
                ch.type AS type_chambre,
                r.date_arrivee,
                r.date_depart,
                r.nombre_personnes,
                r.montant_total,
                r.statut
             FROM reservations r
             INNER JOIN clients c ON r.idC = c.idC
             INNER JOIN chambres ch ON r.idCH = ch.idCH
             WHERE LOWER(TRIM(c.email)) = LOWER(TRIM(?))
             AND r.statut <> 'annulee'
             ORDER BY r.id_reservation DESC`,
            [email]
        );

        return res.json({
            success: true,
            nombre_reservations: reservations.length,
            reservations
        });

    } catch (error) {
        console.error('Erreur mes réservations :', error);

        return res.status(500).json({
            success: false,
            message: 'Erreur lors de la consultation des réservations.'
        });
    }
});

// ==========================================
// ANNULER UNE RESERVATION
// ==========================================

app.patch('/api/reservations/annuler', async (req, res) => {
    const reference = req.body.reference || req.body.id_reservation;
    const email = req.body.email;

    let connexion;
    let transactionActive = false;

    try {
        if (!reference || !email) {
            return res.status(400).json({
                success: false,
                message: 'Référence et adresse e-mail obligatoires.'
            });
        }

        const idReservation = Number(reference);

        if (
            !Number.isSafeInteger(idReservation) ||
            idReservation < 1
        ) {
            return res.status(400).json({
                success: false,
                message: 'Référence de réservation invalide.'
            });
        }

        connexion = await db.getConnection();

        await connexion.beginTransaction();
        transactionActive = true;

        // Vérifier que la réservation appartient à cet e-mail
        const [reservations] = await connexion.execute(
            `SELECT r.id_reservation, r.statut
             FROM reservations r
             INNER JOIN clients c ON r.idC = c.idC
             WHERE r.id_reservation = ?
             AND LOWER(TRIM(c.email)) = LOWER(TRIM(?))
             FOR UPDATE`,
            [idReservation, String(email).trim()]
        );

        if (reservations.length === 0) {
            await connexion.rollback();
            transactionActive = false;

            return res.status(404).json({
                success: false,
                message: 'Réservation introuvable. Vérifiez votre référence et votre e-mail.'
            });
        }

        const reservation = reservations[0];

        if (
            !['en_attente', 'confirmee'].includes(
                String(reservation.statut).toLowerCase()
            )
        ) {
            await connexion.rollback();
            transactionActive = false;

            return res.status(409).json({
                success: false,
                message: 'Cette réservation est déjà annulée ou ne peut plus être annulée.'
            });
        }

        // Annuler sans supprimer l'historique
        await connexion.execute(
            `UPDATE reservations
             SET statut = 'annulee'
             WHERE id_reservation = ?`,
            [idReservation]
        );

        await connexion.commit();
        transactionActive = false;

        return res.json({
            success: true,
            message: 'Votre réservation a été annulée avec succès !',
            id_reservation: idReservation,
            statut: 'annulee'
        });

    } catch (error) {
        if (connexion && transactionActive) {
            try {
                await connexion.rollback();
            } catch (rollbackError) {
                console.error('Erreur rollback annulation :', rollbackError);
            }
        }

        console.error('Erreur annulation :', error);

        return res.status(500).json({
            success: false,
            message: 'Erreur lors de l’annulation de la réservation.'
        });

    } finally {
        if (connexion) {
            connexion.release();
        }
    }
});

// ==========================================
// ROUTES API INCONNUES
// ==========================================

app.use('/api', (req, res) => {
    return res.status(404).json({
        success: false,
        message: 'Route API introuvable.'
    });
});

// ==========================================
// DEMARRAGE DU SERVEUR
// ==========================================

app.listen(PORT, '0.0.0.0', () => {
    console.log(`Serveur TOUMAÏ PLACE lancé sur le port ${PORT}`);
});
