import { Component, OnInit } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-trips',
  standalone: true,
  imports: [FormsModule, DatePipe, CurrencyPipe],
  templateUrl: './trips.html',
  styleUrl: './trips.scss'
})
export class Trips implements OnInit {
  depart = '';
  destination = '';
  date = '';
  compagnieId = '';
  gares: string[] = [];
  compagnies: any[] = [];
  voyages: any[] = [];
  chargement = false;
  erreur = '';
  erreurReservation = '';
  messageReservation = '';
  reservationEnCours: string | null = null;
  nombrePlacesParVoyage: Record<string, number> = {};

  constructor(private api: Api, private router: Router) {}

  ngOnInit(): void {
    this.api.getLignes().subscribe({
      next: (response: any) => {
        const lignes = Array.isArray(response.lignes) ? response.lignes : [];
        this.gares = [...new Set<string>(lignes.flatMap((ligne: any) =>
          Array.isArray(ligne.gares) ? ligne.gares.map((gare: any) => String(gare.nom)) : []
        ))].sort((a, b) => a.localeCompare(b, 'fr'));
      }
    });
    this.api.getCompanies().subscribe({
      next: (response: any) => this.compagnies = response.compagnies || []
    });
  }

  get dateMinimum(): string {
    const maintenant = new Date();
    const annee = maintenant.getFullYear();
    const mois = String(maintenant.getMonth() + 1).padStart(2, '0');
    const jour = String(maintenant.getDate()).padStart(2, '0');
    return `${annee}-${mois}-${jour}`;
  }

  rechercher(): void {
    this.erreur = '';
    this.messageReservation = '';
    this.erreurReservation = '';

    this.depart = this.depart.trim();
    this.destination = this.destination.trim();
    if (!this.depart || !this.destination || !this.date) {
      this.erreur = 'Indiquez le départ, la destination et la date.';
      return;
    }
    if (this.depart.localeCompare(this.destination, 'fr', { sensitivity: 'base' }) === 0) {
      this.erreur = 'Le départ et la destination doivent être différents.';
      return;
    }
    if (this.date < this.dateMinimum) {
      this.erreur = 'La date de départ ne peut pas être passée.';
      return;
    }

    this.chargement = true;
    this.voyages = [];
    this.api.getTrips({
      depart: this.depart,
      destination: this.destination,
      date: this.date,
      compagnieId: this.compagnieId || undefined
    }).subscribe({
      next: (response: any) => {
        const resultats = Array.isArray(response) ? response : response.voyages || response.trips || [];
        this.voyages = resultats.filter((voyage: any) =>
          String(voyage.depart || '').toLocaleLowerCase() === this.depart.toLocaleLowerCase() &&
          String(voyage.destination || '').toLocaleLowerCase() === this.destination.toLocaleLowerCase() &&
          Number(voyage.placesDisponibles ?? 0) > 0
        );
        this.chargement = false;
      },
      error: (error: any) => {
        console.error(error);
        this.erreur = error.error?.message || 'Impossible de récupérer les voyages. Vérifiez que le serveur est démarré.';
        this.chargement = false;
      }
    });
  }

  maximumPlaces(voyage: any): number {
    return Math.min(5, Number(voyage.placesDisponibles ?? 0));
  }

  reserver(voyage: any): void {
    this.messageReservation = '';
    this.erreurReservation = '';
    if (!localStorage.getItem('token')) {
      this.router.navigate(['/login'], { queryParams: { retour: '/trips' } });
      return;
    }
    if (!voyage._id) {
      this.erreurReservation = 'Identifiant du voyage introuvable.';
      return;
    }

    const nombrePlaces = Number(this.nombrePlacesParVoyage[voyage._id] || 1);
    if (!Number.isInteger(nombrePlaces) || nombrePlaces < 1 || nombrePlaces > this.maximumPlaces(voyage)) {
      this.erreurReservation = 'Nombre de places invalide ou insuffisant.';
      return;
    }

    this.reservationEnCours = voyage._id;
    this.api.createBooking({ voyageId: voyage._id, nombrePlaces }).subscribe({
      next: (response: any) => {
        this.reservationEnCours = null;
        this.messageReservation = response.message || 'Votre réservation a été enregistrée.';
        this.router.navigate(['/dashboard']);
      },
      error: (error: any) => {
        this.reservationEnCours = null;
        this.erreurReservation = error.error?.message || 'Impossible de réserver ce voyage. Veuillez réessayer.';
      }
    });
  }
}
