import { Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { DatePipe, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Api } from '../../services/api';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, CurrencyPipe, FormsModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss'
})
export class Dashboard implements OnInit, OnDestroy {
  @ViewChild('cameraVideo') cameraVideo?: ElementRef<HTMLVideoElement>;

  utilisateur: any = null;
  reservations: any[] = [];
  billets: any[] = [];
  moyenPaiement: Record<string, string> = {};
  demoPaiementDisponible = false;
  paiementEnCours: string | null = null;
  messagePaiement = '';
  erreurPaiement = '';
  paiements: any[] = [];
  paiementsClient: any[] = [];
  statistiques: any = null;
  tokenBillet = '';
  resultatScan = '';
  erreurScan = '';
  cameraActive = false;
  private cameraStream?: MediaStream;
  private cameraFrame = 0;
  private detector: any;
  compagnies: any[] = [];
  companyForm: any = { nom: '', telephone: '', email: '', adresse: '' };
  tripForm: any = { compagnieId: '', depart: '', destination: '', dateDepart: '', dateArrivee: '', prix: null, nombrePlaces: 40, bus: '' };
  messageAdmin = '';
  erreurAdmin = '';
  statistiquesCompagnie: any = null;
  voyagesCompagnie: any[] = [];
  reservationsCompagnie: any[] = [];
  compteCompagnie: Record<string, any> = {};
  formulaireAgent: any = { nom: '', email: '', telephone: '', password: '' };

  chargement = true;
  erreur = '';
  sectionActive = 'haut';

  constructor(
    private api: Api,
    private router: Router
  ) {}

  naviguerVersSection(id: string, event: Event): void {
    event.preventDefault();
    this.sectionActive = id;
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  ngOnInit(): void {
    const utilisateurEnCache = localStorage.getItem('utilisateur');
    if (utilisateurEnCache) {
      try {
        this.utilisateur = JSON.parse(utilisateurEnCache);
      } catch {
        localStorage.removeItem('utilisateur');
      }
    }

    this.chargerProfil();
    this.chargerReservations();
    this.chargerBillets();
    this.api.getPaymentMethods().subscribe({ next: (r: any) => this.demoPaiementDisponible = Boolean(r.demoAvailable) });
  }

  chargerBillets(): void {
    this.api.getMyTickets().subscribe({
      next: (response: any) => this.billets = response.billets || [],
      error: () => this.erreur = 'Impossible de charger vos billets.'
    });
  }

  payer(reservation: any): void {
    this.messagePaiement = '';
    this.erreurPaiement = '';
    this.paiementEnCours = reservation._id;
    this.api.initiatePayment({
      reservationId: reservation._id,
      moyenPaiement: this.moyenPaiement[reservation._id] || 'wave'
    }).subscribe({
      next: (response: any) => {
        this.paiementEnCours = null;
        this.messagePaiement = response.information || response.message;
        if (response.paiement) this.paiementsClient = [response.paiement, ...this.paiementsClient.filter(p => p.reservationId !== reservation._id)];
        if (response.paiement?.statut === 'paye') {
          this.chargerReservations();
          this.chargerBillets();
        }
      },
      error: (error: any) => {
        this.paiementEnCours = null;
        if (error.error?.paiement) this.paiementsClient = [error.error.paiement, ...this.paiementsClient.filter(p => p.reservationId !== reservation._id)];
        this.erreurPaiement = error.error?.message || 'Impossible d’initier le paiement.';
      }
    });
  }

  actualiserCompte(): void {
    this.chargerReservations();
    this.chargerBillets();
    this.api.getMyPayments().subscribe({ next: (r: any) => this.paiementsClient = r.paiements || [] });
  }

  verifierStatutPaiement(paiement: any): void {
    this.erreurPaiement = '';
    this.api.refreshPaymentStatus(paiement._id).subscribe({
      next: (r: any) => {
        Object.assign(paiement, r.paiement);
        this.actualiserCompte();
      },
      error: (e: any) => this.erreurPaiement = e.error?.message || 'Impossible de vérifier ce paiement.'
    });
  }

  paiementDe(reservationId: string): any {
    return this.paiementsClient.find(p => p.reservationId === reservationId && p.statut === 'en_attente');
  }

  annulerReservation(reservation: any): void {
    this.api.cancelBooking(reservation._id).subscribe({
      next: (r: any) => { this.messagePaiement = r.message; this.chargerReservations(); },
      error: (e: any) => this.erreurPaiement = e.error?.message || 'Annulation impossible.'
    });
  }

  chargerProfil(): void {
    this.api.getProfile().subscribe({
      next: (response: any) => {
        this.utilisateur = response.utilisateur || response;
        localStorage.setItem('utilisateur', JSON.stringify(this.utilisateur));
        if (this.utilisateur?.role === 'admin') {
          this.api.getAdminDashboard().subscribe({ next: (r: any) => this.statistiques = r.statistiques });
          this.api.getCompanies().subscribe({ next: (r: any) => this.compagnies = r.compagnies || [] });
        }
        if (this.utilisateur?.role === 'company') {
          this.api.getCompanyDashboard().subscribe({
            next: (r: any) => {
              this.statistiquesCompagnie = r.statistiques;
              this.compagnies = [r.compagnie];
              this.voyagesCompagnie = r.voyages || [];
              this.reservationsCompagnie = r.reservations || [];
              this.tripForm.compagnieId = r.compagnie._id;
            },
            error: (e: any) => this.erreurAdmin = e.error?.message || 'Impossible de charger votre compagnie.'
          });
        }
        if (['agent', 'admin'].includes(this.utilisateur?.role)) {
          this.api.getAgencyPendingPayments().subscribe({ next: (r: any) => this.paiements = r.paiements || [] });
        }
        this.api.getMyPayments().subscribe({ next: (r: any) => this.paiementsClient = r.paiements || [] });
      },
      error: () => {
        this.deconnecter();
      }
    });
  }

  chargerReservations(): void {
    this.api.getMyBookings().subscribe({
      next: (response: any) => {
        this.reservations = Array.isArray(response)
          ? response
          : response.reservations || response.bookings || [];

        this.chargement = false;
      },
      error: () => {
        this.erreur = 'Impossible de charger vos réservations.';
        this.chargement = false;
      }
    });
  }

  confirmerPaiement(paiement: any): void {
    this.api.confirmAgencyPayment(paiement._id).subscribe({
      next: () => {
        paiement.statut = 'paye';
        this.chargerReservations();
        this.chargerBillets();
      },
      error: (e: any) => this.erreurPaiement = e.error?.message || 'Confirmation impossible.'
    });
  }

  confirmerPaiementDemo(paiement: any): void {
    this.erreurPaiement = '';
    this.api.confirmDemoPayment(paiement._id).subscribe({
      next: (r: any) => {
        this.messagePaiement = r.message;
        this.actualiserCompte();
      },
      error: (e: any) => this.erreurPaiement = e.error?.message || 'Validation démo impossible.'
    });
  }

  verifierBillet(): void {
    this.resultatScan = '';
    this.erreurScan = '';
    this.api.verifyTicket(this.tokenBillet.trim()).subscribe({
      next: (r: any) => { this.resultatScan = `${r.message} ${r.billet.numero}`; this.tokenBillet = ''; },
      error: (e: any) => this.erreurScan = e.error?.message || 'Billet invalide.'
    });
  }

  async demarrerCamera(): Promise<void> {
    this.erreurScan = '';
    const BarcodeDetector = (window as any).BarcodeDetector;
    if (!BarcodeDetector || !navigator.mediaDevices?.getUserMedia) {
      this.erreurScan = 'La lecture caméra n’est pas prise en charge par ce navigateur. Utilisez un lecteur QR relié au clavier et le champ manuel.';
      return;
    }
    try {
      this.detector = new BarcodeDetector({ formats: ['qr_code'] });
      this.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      this.cameraActive = true;
      const video = this.cameraVideo?.nativeElement;
      if (video) {
        video.srcObject = this.cameraStream;
        await video.play();
        this.lireImage();
      }
    } catch {
      this.erreurScan = 'Impossible d’ouvrir la caméra. Autorisez son accès ou utilisez un lecteur QR externe.';
      this.arreterCamera();
    }
  }

  private lireImage(): void {
    const video = this.cameraVideo?.nativeElement;
    if (!this.cameraActive || !video || video.readyState < 2) {
      this.cameraFrame = requestAnimationFrame(() => this.lireImage());
      return;
    }
    this.detector.detect(video).then((codes: any[]) => {
      if (codes?.[0]?.rawValue) {
        this.tokenBillet = codes[0].rawValue;
        this.arreterCamera();
        this.verifierBillet();
        return;
      }
      this.cameraFrame = requestAnimationFrame(() => this.lireImage());
    }).catch(() => this.cameraFrame = requestAnimationFrame(() => this.lireImage()));
  }

  arreterCamera(): void {
    this.cameraActive = false;
    cancelAnimationFrame(this.cameraFrame);
    this.cameraStream?.getTracks().forEach(track => track.stop());
    this.cameraStream = undefined;
  }

  ngOnDestroy(): void { this.arreterCamera(); }

  creerCompagnie(): void {
    this.messageAdmin = ''; this.erreurAdmin = '';
    this.api.createCompany(this.companyForm).subscribe({
      next: (r: any) => { this.messageAdmin = r.message; this.companyForm = { nom: '', telephone: '', email: '', adresse: '' }; this.api.getCompanies().subscribe((c: any) => this.compagnies = c.compagnies || []); },
      error: (e: any) => this.erreurAdmin = e.error?.message || 'Création de la compagnie impossible.'
    });
  }

  creerCompteCompagnie(compagnie: any): void {
    this.messageAdmin = ''; this.erreurAdmin = '';
    this.api.createCompanyAccount(compagnie._id, this.compteCompagnie[compagnie._id]).subscribe({
      next: () => { this.messageAdmin = `Compte compagnie créé pour ${compagnie.nom}.`; this.compteCompagnie[compagnie._id] = {}; },
      error: (e: any) => this.erreurAdmin = e.error?.message || 'Création du compte impossible.'
    });
  }

  formulaireCompte(companyId: string): any {
    return this.compteCompagnie[companyId] ||= { nom: '', email: '', telephone: '', password: '' };
  }

  creerAgent(): void {
    this.messageAdmin = ''; this.erreurAdmin = '';
    this.api.createAgent(this.formulaireAgent).subscribe({
      next: (r: any) => { this.messageAdmin = `Compte agent créé pour ${r.agent.nom}.`; this.formulaireAgent = { nom: '', email: '', telephone: '', password: '' }; },
      error: (e: any) => this.erreurAdmin = e.error?.message || 'Création du compte agent impossible.'
    });
  }

  creerVoyage(): void {
    this.messageAdmin = ''; this.erreurAdmin = '';
    const depart = new Date(this.tripForm.dateDepart);
    const arrivee = new Date(this.tripForm.dateArrivee);
    if (Number.isNaN(depart.getTime()) || Number.isNaN(arrivee.getTime()) || arrivee <= depart) {
      this.erreurAdmin = 'Vérifiez les dates de départ et d’arrivée.';
      return;
    }
    const payload = { ...this.tripForm, dateDepart: depart.toISOString(), dateArrivee: arrivee.toISOString(), prix: Number(this.tripForm.prix), nombrePlaces: Number(this.tripForm.nombrePlaces) };
    this.api.createTrip(payload).subscribe({
      next: (r: any) => {
        this.messageAdmin = r.message;
        if (this.utilisateur?.role === 'company') {
          this.api.getCompanyDashboard().subscribe({ next: (d: any) => { this.statistiquesCompagnie = d.statistiques; this.voyagesCompagnie = d.voyages || []; this.reservationsCompagnie = d.reservations || []; } });
        }
      },
      error: (e: any) => this.erreurAdmin = e.error?.message || 'Publication du voyage impossible.'
    });
  }

  get nombreReservations(): number {
    return this.reservations.length;
  }

  get nombreEnAttente(): number {
    return this.reservations.filter(
      r => r.paiementStatut === 'en_attente'
    ).length;
  }

  get nombreConfirmees(): number {
    return this.reservations.filter(
      r => r.statut === 'confirmee'
    ).length;
  }

  deconnecter(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('utilisateur');
    this.router.navigate(['/login']);
  }
}
