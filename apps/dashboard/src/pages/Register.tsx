import { zodResolver } from '@hookform/resolvers/zod';
import { userRegistrationSchema, z } from '@tracker-0/shared';
import axios from 'axios';
import { AlertCircle, LogIn, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../lib/api';

type RegisterFormValues = z.infer<typeof userRegistrationSchema>;

export function Register() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(userRegistrationSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setError('');
    try {
      await apiClient.post('/auth/register', data);
      void navigate('/login', { state: { message: 'Registration successful! Please log in.' } });
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { error?: string; details?: string } | undefined;
        setError(data?.error ?? data?.details ?? 'Registration failed. Please try again.');
      } else {
        setError('Registration failed. Please try again.');
      }
    }
  };

  return (
    <div
      className="auth-wrapper"
      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '20px' }}
    >
      <div className="card" style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column' }}>
        <div
          className="card-header"
          style={{ justifyContent: 'center', borderBottom: 'none', paddingBottom: 0, marginBottom: 20 }}
        >
          <div style={{ textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.5rem', color: 'var(--color-text)', marginBottom: '4px' }}>Create Account</h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Sign up to start tracking bugs</p>
          </div>
        </div>

        {error && (
          <div className="error-banner" style={{ marginBottom: 20 }}>
            <AlertCircle size={16} />
            {error}
          </div>
        )}

        <form
          onSubmit={e => {
            void handleSubmit(onSubmit)(e);
          }}
        >
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input id="name" type="text" className="input" placeholder="John Doe" {...register('name')} />
            {errors.name && (
              <p style={{ color: 'var(--color-danger)', fontSize: '0.75rem', marginTop: 4 }}>{errors.name.message}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input id="email" type="email" className="input" placeholder="name@example.com" {...register('email')} />
            {errors.email && (
              <p style={{ color: 'var(--color-danger)', fontSize: '0.75rem', marginTop: 4 }}>{errors.email.message}</p>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input id="password" type="password" className="input" placeholder="••••••••" {...register('password')} />
            {errors.password && (
              <p style={{ color: 'var(--color-danger)', fontSize: '0.75rem', marginTop: 4 }}>
                {errors.password.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ width: '100%', justifyContent: 'center', marginTop: 10 }}
          >
            <UserPlus size={16} />
            {isSubmitting ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <div style={{ marginTop: 24, textAlign: 'center', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--color-text-dim)' }}>Already have an account? </span>
          <Link to="/login" style={{ fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            Log in <LogIn size={12} />
          </Link>
        </div>
      </div>
    </div>
  );
}
