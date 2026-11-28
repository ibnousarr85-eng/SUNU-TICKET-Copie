import { CurrencyPipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Api } from '../../services/api';

const LIGNES_SECOURS = [
  {
    code: 'A',
    nom: 'Express Dakar – Diamniadio',
    mode: 'Train',
    premier: '05:00',
    dernier: '22:00',
    frequenceMin: 20,
    minutesParKm: 1.5,
    tarifs: { '1': 500, '2': 1000, '3': 1500 },
    gares: [
      { nom: 'Dakar', km: 0, zone: 1 },
      { nom: 'Colobane', km: 3, zone: 1 },
      { nom: 'Thiaroye', km: 16, zone: 2 },
      { nom: 'Diamniadio', km: 36, zone: 3 }
    ]
  },
  {
    code: 'B',
    nom: 'Rapide Petersen – Guédiawaye',
    mode: 'Bus',
    premier: '05:30',
    dernier: '23:00',
    frequenceMin: 10,
    minutesParKm: 3,
    tarifs: { '1': 300, '2': 500 },
    gares: [
      { nom: 'Petersen', km: 0, zone: 1 },
      { nom: 'Liberté 6', km: 8, zone: 1 },
      { nom: 'Guédiawaye', km: 18, zone: 2 }
    ]
  }
];

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [RouterLink, CurrencyPipe],
  templateUrl: './home.html',
  styleUrl: './home.scss'
})
export class Home implements OnInit {
  destinations: any[] = [];
  trajetVedette: any = null;
  chargementLignes = false;
  erreurLignes = '';

  constructor(private api: Api) {
    this.appliquerLignes(LIGNES_SECOURS);
  }

  ngOnInit(): void {
    this.api.getLignes().subscribe({
      next: (response: any) => {
        const lignes = Array.isArray(response.lignes) ? response.lignes : [];
        if (lignes.length) this.appliquerLignes(lignes);
        this.chargementLignes = false;
      },
      error: () => this.chargementLignes = false
    });
  }

  private appliquerLignes(lignes: any[]): void {
    this.destinations = lignes.flatMap((ligne: any) => this.creerDestinations(ligne));
    const derniereGare = lignes[0]?.gares?.at(-1);
    this.trajetVedette = this.destinations.find(
      trajet => trajet.ligneCode === lignes[0]?.code && trajet.ville === derniereGare?.nom
    ) || this.destinations[0] || null;
  }

  private creerDestinations(ligne: any): any[] {
    if (!Array.isArray(ligne.gares) || ligne.gares.length < 2) return [];
    const depart = ligne.gares[0];
    const zones: number[] = [...new Set<number>(ligne.gares.map((gare: any) => Number(gare.zone)))].sort((a, b) => a - b);

    return zones
      .map(zone => ligne.gares.filter((gare: any) => gare.zone === zone).at(-1))
      .filter((arrivee: any) => arrivee && arrivee.nom !== depart.nom)
      .map((arrivee: any) => {
        const nombreZones = Math.abs(arrivee.zone - depart.zone) + 1;
        const minutes = Math.round(Math.abs(arrivee.km - depart.km) * ligne.minutesParKm);
        return {
          id: `${ligne.code}-${arrivee.nom}`,
          ligneCode: ligne.code,
          ligneNom: ligne.nom,
          mode: ligne.mode,
          depart: depart.nom,
          ville: arrivee.nom,
          prix: ligne.tarifs[String(nombreZones)],
          nombreZones,
          duree: minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`,
          premier: ligne.premier,
          dernier: ligne.dernier,
          frequenceMin: ligne.frequenceMin
        };
      })
      .filter((trajet: any) => Number.isFinite(trajet.prix));
  }
}
