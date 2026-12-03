import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  Alert,
  AuthLayout,
  Badge,
  Button,
  FormError,
  FormField,
  Input,
  PasswordField,
  RoleCard,
  TextField,
  cn,
} from '../index';

describe('cn', () => {
  it('drops falsy values', () => {
    expect(cn('a', false, null, undefined, 'b')).toBe('a b');
  });
});

describe('Button', () => {
  it('defaults to type=button and primary styles', () => {
    const html = renderToStaticMarkup(<Button>Save</Button>);
    expect(html).toContain('type="button"');
    expect(html).toContain('bg-forest-800');
  });

  it('is disabled and busy while loading', () => {
    const html = renderToStaticMarkup(<Button loading>Save</Button>);
    expect(html).toContain('disabled');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('role="status"');
  });
});

describe('Input / FormField', () => {
  it('flags invalid inputs accessibly', () => {
    expect(renderToStaticMarkup(<Input invalid />)).toContain('aria-invalid="true"');
  });

  it('shows the error instead of the hint, announced as an alert', () => {
    const html = renderToStaticMarkup(
      <FormField htmlFor="email" label="Email" hint="We never share it" error="Invalid email">
        <Input id="email" />
      </FormField>,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('Invalid email');
    expect(html).not.toContain('We never share it');
  });
});

describe('Badge', () => {
  it('applies tone classes', () => {
    expect(renderToStaticMarkup(<Badge tone="danger">Rejected</Badge>)).toContain(
      'text-danger-700',
    );
  });
});

describe('auth components', () => {
  it('wires TextField label, error and aria attributes', () => {
    const html = renderToStaticMarkup(<TextField label="Email" error="Invalid email" required />);
    expect(html).toContain('<label');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('role="alert"');
    expect(html).toMatch(/aria-describedby="[^"]+-error"/);
  });

  it('PasswordField starts hidden with an accessible toggle', () => {
    const html = renderToStaticMarkup(<PasswordField label="Password" />);
    expect(html).toContain('type="password"');
    expect(html).toContain('aria-label="Show password"');
    expect(html).toContain('autoCapitalize="none"');
  });

  it('Alert announces errors assertively and renders FormError only when there is a message', () => {
    expect(renderToStaticMarkup(<Alert tone="error">Nope</Alert>)).toContain('role="alert"');
    expect(renderToStaticMarkup(<Alert tone="success">Done</Alert>)).toContain('role="status"');
    expect(renderToStaticMarkup(<FormError message="" />)).toBe('');
    expect(renderToStaticMarkup(<FormError message="Bad" />)).toContain('Bad');
  });

  it('RoleCard exposes radio semantics', () => {
    const html = renderToStaticMarkup(
      <RoleCard title="Buyer" description="d" selected onSelect={() => {}} />,
    );
    expect(html).toContain('role="radio"');
    expect(html).toContain('aria-checked="true"');
  });

  it('AuthLayout renders title, subtitle and footer', () => {
    const html = renderToStaticMarkup(
      <AuthLayout title="Sign in" subtitle="Welcome" footer={<a href="/x">Register</a>}>
        <p>form</p>
      </AuthLayout>,
    );
    expect(html).toContain('<h1');
    expect(html).toContain('Welcome');
    expect(html).toContain('Register');
  });
});
