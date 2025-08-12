import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auth.component.html',
  styleUrls: ['./auth.component.scss']
})
export class AuthComponent {
  message = '';
  messageType: 'success' | 'danger' = 'success';
  loading = false;
  activeTab: 'login' | 'register' = 'login';

  loginData = {
    email: '',
    password: ''
  };

  registerData = {
    username: '',
    email: '',
    password: ''
  };

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  setActiveTab(tab: 'login' | 'register'): void {
    this.activeTab = tab;
    this.message = '';
  }

  onLogin(): void {
    this.loading = true;
    this.message = '';
    this.authService.login(this.loginData.email, this.loginData.password).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.message = 'Inicio de sesión exitoso';
          this.messageType = 'success';
          setTimeout(() => {
            this.router.navigate(['/dashboard']);
          }, 1500);
        } else {
          this.message = response.message || 'Credenciales incorrectas';
          this.messageType = 'danger';
        }
      },
      error: (error) => {
        this.loading = false;
        if (error.status === 400 && error.error?.message && error.error.message.toLowerCase().includes('credencial')) {
          this.message = 'Credenciales inválidas. Verifica tu correo y contraseña.';
        } else {
          this.message = 'Error al iniciar sesión';
        }
        this.messageType = 'danger';
      }
    });
  }

  onRegister(): void {
    this.loading = true;
    this.message = '';
    this.authService.register(
      this.registerData.username,
      this.registerData.email,
      this.registerData.password
    ).subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.message = 'Cuenta creada exitosamente. Puedes iniciar sesión ahora.';
          this.messageType = 'success';
          setTimeout(() => {
            this.activeTab = 'login';
            this.message = '';
            this.registerData = { username: '', email: '', password: '' };
          }, 2000);
        } else {
          this.message = response.message || 'Error al crear la cuenta';
          this.messageType = 'danger';
        }
      },
      error: () => {
        this.loading = false;
        this.message = 'Error al crear la cuenta';
        this.messageType = 'danger';
      }
    });
  }
}
