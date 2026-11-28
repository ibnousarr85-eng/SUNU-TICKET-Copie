import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class Api {
  private readonly baseUrl = `${String((window as any).SUNU_TICKET_CONFIG?.apiUrl || '/api').replace(/\/+$/, '')}/v1`;

  constructor(private http: HttpClient) {}

  // Récupérer les lignes de transport
getLignes(): Observable<any> {
  return this.http.get(`${this.baseUrl}/lignes`);
}

  // Récupérer les voyages
  getTrips(filtres?: {
    depart?: string;
    destination?: string;
    date?: string;
    compagnieId?: string;
  }): Observable<any> {
    const params: Record<string, string> = {};
    if (filtres?.depart) params['depart'] = filtres.depart;
    if (filtres?.destination) params['destination'] = filtres.destination;
    if (filtres?.date) params['date'] = filtres.date;
    if (filtres?.compagnieId) params['compagnieId'] = filtres.compagnieId;

    return this.http.get(`${this.baseUrl}/trips`, {
      params
    });
  }

  // Récupérer les compagnies
  getCompanies(): Observable<any> {
    return this.http.get(`${this.baseUrl}/companies`);
  }

  getCompanyDashboard(): Observable<any> {
    return this.http.get(`${this.baseUrl}/companies/me/dashboard`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  createCompanyAccount(companyId: string, data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/companies/${companyId}/account`, data, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  createAgent(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/agents`, data, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  // Inscription
  register(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/register`, data);
  }

  // Connexion
  login(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/auth/login`, data);
  }

  // Récupérer le profil connecté
  getProfile(): Observable<any> {
    return this.http.get(`${this.baseUrl}/me`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
  }

  // Réserver un voyage
  createBooking(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/bookings`, data, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
  }

  cancelBooking(id: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/bookings/${id}/cancel`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  // Récupérer mes réservations
  getMyBookings(): Observable<any> {
    return this.http.get(`${this.baseUrl}/bookings/my-bookings`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`
      }
    });
  }

  initiatePayment(data: { reservationId: string; moyenPaiement: string }): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/initiate`, data, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  getPaymentMethods(): Observable<any> {
    return this.http.get(`${this.baseUrl}/payments/methods`);
  }

  getMyTickets(): Observable<any> {
    return this.http.get(`${this.baseUrl}/tickets/my-tickets`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  verifyTicket(token: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/tickets/verify`, { token }, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  confirmAgencyPayment(paymentId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/${paymentId}/confirm-agency`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  confirmDemoPayment(paymentId: string): Observable<any> {
    return this.http.post(`${this.baseUrl}/payments/${paymentId}/confirm-demo`, {}, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  getMyPayments(): Observable<any> {
    return this.http.get(`${this.baseUrl}/payments/my-payments`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  refreshPaymentStatus(paymentId: string): Observable<any> {
    return this.http.get(`${this.baseUrl}/payments/${paymentId}/status`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  getAgencyPendingPayments(): Observable<any> {
    return this.http.get(`${this.baseUrl}/payments/agency-pending`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  getAdminDashboard(): Observable<any> {
    return this.http.get(`${this.baseUrl}/dashboard`, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  createCompany(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/companies`, data, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }

  createTrip(data: any): Observable<any> {
    return this.http.post(`${this.baseUrl}/trips`, data, {
      headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
    });
  }
}
