import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { Api } from '../../services/api';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './register.html',
  styleUrl: './register.scss'
})
export class Register {
  nom = '';
  email = '';
  telephone = '';
  password = '';
  confirmation = '';

  chargement = false;
  erreur = '';
  succes = '';

  constructor(
    private api: Api,
    private router: Router
  ) {}

  inscrire(): void {
    this.erreur = '';
    this.succes = '';

    if (!this.nom || !this.email || !this.telephone || !this.password) {
      this.erreur = 'Veuillez remplir tous les champs.';
      return;
    }

    if (this.password.length < 8) {
      this.erreur = 'Le mot de passe doit contenir au moins 8 caractères.';
      return;
    }

    if (this.password !== this.confirmation) {
      this.erreur = 'Les mots de passe ne correspondent pas.';
      return;
    }

    this.chargement = true;

    this.api.register({
      nom: this.nom,
      email: this.email,
      telephone: this.telephone,
      password: this.password
    }).pipe(timeout({ first: 15000 })).subscribe({
      next: (response: any) => {
        this.chargement = false;
        this.succes = response.message || 'Compte créé avec succès.';

        setTimeout(() => {
          this.router.navigate(['/login']);
        }, 1500);
      },

      error: (error) => {
        this.chargement = false;
        this.erreur = error.name === 'TimeoutError'
          ? "Le serveur met trop de temps à répondre. Vérifiez que l’API est démarrée, puis réessayez."
          : error.error?.message || 'Impossible de créer votre compte.';
      }
    });
  }
}
