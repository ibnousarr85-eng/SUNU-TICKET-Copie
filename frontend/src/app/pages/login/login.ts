import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { timeout } from 'rxjs';
import { Api } from '../../services/api';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login {
  email = '';
  password = '';

  chargement = false;
  erreur = '';

  constructor(
    private api: Api,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  connecter(): void {
    this.erreur = '';

    if (!this.email || !this.password) {
      this.erreur = 'Veuillez remplir tous les champs.';
      return;
    }

    this.chargement = true;

    this.api.login({
      email: this.email.trim(),
      password: this.password
    }).pipe(timeout({ first: 15000 })).subscribe({
      next: (response: any) => {
        this.chargement = false;

        localStorage.setItem('token', response.token);
        localStorage.setItem(
          'utilisateur',
          JSON.stringify(response.utilisateur)
        );

        const retour = this.route.snapshot.queryParamMap.get('retour');
        this.router.navigate([retour === '/trips' ? '/trips' : '/dashboard']);
      },

      error: (error) => {
        this.chargement = false;
        this.erreur = error.name === 'TimeoutError'
          ? "Le serveur met trop de temps à répondre. Vérifiez que l’API est démarrée, puis réessayez."
          : error.error?.message || 'Adresse e-mail ou mot de passe incorrect.';
      }
    });
  }
}
