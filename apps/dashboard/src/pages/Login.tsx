import { zodResolver } from '@hookform/resolvers/zod';
import { userLoginSchema, z } from '@tracker-0/shared';
import axios from 'axios';
import { AlertCircle, CheckCircle, LogIn } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { apiClient } from '../lib/api';
import { useAuthStore } from '../store/auth';

type LoginFormValues = z.infer<typeof userLoginSchema>;

interface LoginResponse {
  token: string;
  user: {
    _id: string;
    email: string;
    name: string;
    role: 'admin' | 'developer' | 'tester';
  };
}

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const setAuth = useAuthStore(state => state.setAuth);

  const message = (location.state as { message?: string } | null)?.message;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(userLoginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (data: LoginFormValues) => {
    setError('');
    try {
      const response = await apiClient.post<LoginResponse>('/auth/login', data);
      const { token, user } = response.data;

      setAuth(token, {
        _id: user._id,
        email: user.email,
        name: user.name,
        role: user.role,
        apiKey: 'tk0_dev_placeholder_key_12345',
        createdAt: new Date().toISOString(),
      });

      void navigate('/');
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        const data = err.response?.data as { error?: string } | undefined;
        setError(data?.error ?? 'Invalid credentials. Please try again.');
      } else {
        setError('Something went wrong. Please try again.');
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
            <h2 style={{ fontSize: '1.5rem', color: 'var(--color-text)', marginBottom: '4px' }}>Welcome Back</h2>
            <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>Log in to access your dashboard</p>
          </div>
        </div>

        {message && (
          <div
            className="toast toast-success"
            style={{ marginBottom: 20, animation: 'none', position: 'static', maxWidth: '100%', boxShadow: 'none' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CheckCircle size={16} />
              {message}
            </div>
          </div>
        )}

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
            <LogIn size={16} />
            {isSubmitting ? 'Logging in...' : 'Log In'}
          </button>
        </form>

        <div style={{ marginTop: 24, textAlign: 'center', fontSize: '0.85rem' }}>
          <span style={{ color: 'var(--color-text-dim)' }}>Don&apos;t have an account? </span>
          <Link to="/register" style={{ fontWeight: 600, color: 'var(--color-accent)' }}>
            Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
