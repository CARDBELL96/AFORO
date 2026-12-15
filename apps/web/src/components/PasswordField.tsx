import { useId, useState } from 'react';
import { passwordMaximumBytes, passwordMinimum, passwordRequirements } from '../lib/identity/password';

export function PasswordField({ creating }: { creating: boolean }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState('');
  const requirements = passwordRequirements(value);
  const tooLong = !requirements.maximum;
  const minimum = creating ? passwordMinimum : 1;
  return <div className="account-password">
    <label htmlFor={id}>Contraseña</label>
    <div className="account-password__input">
      <input id={id} name="password" type={shown ? 'text' : 'password'}
        autoComplete={creating ? 'new-password' : 'current-password'} required minLength={minimum}
        value={value} aria-invalid={tooLong || undefined}
        aria-describedby={creating || tooLong ? id + '-rules' : undefined}
        onChange={event => {
          const input = event.currentTarget;
          const permitted = passwordRequirements(input.value).maximum;
          input.setCustomValidity(permitted ? '' : 'La contraseña excede el máximo permitido.');
          setValue(input.value);
        }} />
      <button type="button" className="account-password__toggle" aria-pressed={shown}
        aria-controls={id} aria-label={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'}
        onClick={() => setShown(current => !current)}>
        {shown ? 'Ocultar' : 'Mostrar'}
      </button>
    </div>
    {(creating || tooLong) && <ul id={id + '-rules'} className="account-password__rules" aria-live="polite">
      {creating && <li data-met={requirements.minimum}>
        <span aria-hidden="true">{requirements.minimum ? '✓' : '○'}</span>
        {passwordMinimum} caracteres como mínimo{requirements.minimum ? ' · cumplido' : ''}
      </li>}
      {tooLong && <li>Supera el máximo de {passwordMaximumBytes} bytes.</li>}
    </ul>}
  </div>;
}
