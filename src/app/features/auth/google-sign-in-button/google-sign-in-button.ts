import { Component, ElementRef, OnInit, inject, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';
import { Alert } from '../../../core/services/alert';
import { AlertType } from '../../../core/enums/alert-type.enum';
import { environment } from '../../../../environments/environment';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { returnUrlOrHome } from '../../../core/utils/return-url';

const SIGN_IN_GENERIC_ERROR = 'Could not sign in with Google. Please try again.';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }): void;
          renderButton(
            parent: HTMLElement,
            options: { type: string; theme: string; size: string; locale: string },
          ): void;
        };
      };
    };
  }
}

@Component({
  selector: 'app-google-sign-in-button',
  templateUrl: './google-sign-in-button.html',
})
export class GoogleSignInButton implements OnInit {
  private auth = inject(Auth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private alert = inject(Alert);
  private buttonContainer = viewChild.required<ElementRef<HTMLDivElement>>('buttonContainer');

  ngOnInit(): void {
    this.loadGoogleScript()
      .then(() => this.renderButton())
      .catch(() => {
        this.alert.show(
          'Could not load Google sign-in. Please try again or use email/password.',
          AlertType.Error,
        );
      });
  }

  private loadGoogleScript(): Promise<void> {
    if (window.google?.accounts?.id) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      // The visible button language comes from the script's `hl` parameter;
      // `locale` in renderButton() only sets the accessible label.
      script.src = 'https://accounts.google.com/gsi/client?hl=en';
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Failed to load Google Identity Services script'));
      document.head.appendChild(script);
    });
  }

  private renderButton(): void {
    window.google!.accounts.id.initialize({
      client_id: environment.googleClientId,
      callback: (response) => this.handleCredentialResponse(response.credential),
    });
    window.google!.accounts.id.renderButton(this.buttonContainer().nativeElement, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      locale: 'en',
    });
  }

  handleCredentialResponse(credential: string): void {
    if (!credential) {
      this.alert.show(SIGN_IN_GENERIC_ERROR, AlertType.Error);
      return;
    }

    this.auth.loginWithGoogle(credential).subscribe({
      next: () => {
        this.router.navigateByUrl(
          returnUrlOrHome(this.route.snapshot.queryParamMap.get('returnUrl')),
        );
      },
      error: (err: unknown) => {
        // The backend's message when it sends one (e.g. an unverified account
        // with this email, or a blocked account), else the generic retry text.
        this.alert.show(apiErrorMessage(err, SIGN_IN_GENERIC_ERROR), AlertType.Error);
      },
    });
  }
}
