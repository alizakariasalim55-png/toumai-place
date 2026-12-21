import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import db from './database.js';
import path from 'node:path';

dotenv.config();

const app = express();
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
    res.sendFile(path.join(dossierDist, 'index.html'));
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
            'SELECT * FROM chambres'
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
        mode_paiement
    } = req.body;

    let connexion;

    try {
        // Vérification des champs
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

        // Vérifier le mode de paiement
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

        // Vérifier les dates
        const arrivee = new Date(`${date_arrivee}T00:00:00Z`);
        const depart = new Date(`${date_depart}T00:00:00Z`);

        if (
            Number.isNaN(arrivee.getTime()) ||
            Number.isNaN(depart.getTime()) ||
            arrivee.toISOString().slice(0, 10) !== date_arrivee ||
            depart.toISOString().slice(0, 10) !== date_depart ||
            depart <= arrivee
        ) {
            return res.status(400).json({
                success: false,
