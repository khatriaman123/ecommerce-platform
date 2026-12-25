import { useState } from 'react';
import TextField from './TextField.jsx';

function PasswordField(props) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <TextField {...props} type={isVisible ? 'text' : 'password'}>
      <button
        className="password-visibility-button"
        type="button"
        aria-label={`${isVisible ? 'Hide' : 'Show'} ${props.label.toLowerCase()}`}
        aria-pressed={isVisible}
        onClick={() => setIsVisible((visible) => !visible)}
      >
        {isVisible ? 'Hide' : 'Show'}
      </button>
    </TextField>
  );
}

export default PasswordField;
