export function BraunLogo({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 116 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="BRAUN"
      role="img"
    >
      {/* B */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2 7H14.2C18.2 7 20.6 9.1 20.6 12.6C20.6 15.0 19.3 16.8 17.2 17.6C19.8 18.4 21.2 20.4 21.2 23.3C21.2 27.3 18.4 29.8 14.0 29.8H2V7ZM7.2 15.8H12.9C14.5 15.8 15.4 14.9 15.4 13.5C15.4 12.0 14.5 11.2 12.9 11.2H7.2V15.8ZM7.2 25.5H13.1C14.9 25.5 15.9 24.5 15.9 22.8C15.9 21.1 14.9 20.1 13.1 20.1H7.2V25.5Z"
        fill="currentColor"
      />
      {/* R (characteristic straight right leg) */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M24.8 7H36.6C41.1 7 43.9 9.7 43.9 14.0C43.9 17.0 42.3 19.2 39.7 20.1C42.2 20.8 43.6 22.7 43.6 25.6V29.8H38.4V25.7C38.4 23.4 37.3 22.2 35.1 22.2H30.0V29.8H24.8V7ZM30.0 17.9H35.4C37.4 17.9 38.6 16.7 38.6 14.6C38.6 12.5 37.4 11.3 35.4 11.3H30.0V17.9Z"
        fill="currentColor"
      />
      {/* A (iconic taller arched Braun 'A') */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M47.6 11.2C47.6 5.2 51.6 1.6 57.6 1.6C63.6 1.6 67.6 5.2 67.6 11.2V29.8H62.3V21.5H52.9V29.8H47.6V11.2ZM52.9 17.2H62.3V11.4C62.3 8.0 60.5 6.1 57.6 6.1C54.7 6.1 52.9 8.0 52.9 11.4V17.2Z"
        fill="currentColor"
      />
      {/* U */}
      <path
        d="M71.5 7H76.8V21.6C76.8 24.3 78.4 25.8 81.1 25.8C83.8 25.8 85.4 24.3 85.4 21.6V7H90.7V21.8C90.7 27.1 87.0 30.2 81.1 30.2C75.2 30.2 71.5 27.1 71.5 21.8V7Z"
        fill="currentColor"
      />
      {/* n (classic arched Braun 'n') */}
      <path
        d="M94.7 14.8C94.7 9.6 98.4 6.6 104.3 6.6C110.2 6.6 113.9 9.6 113.9 14.8V29.8H108.6V15.1C108.6 12.4 107.0 10.9 104.3 10.9C101.6 10.9 100.0 12.4 100.0 15.1V29.8H94.7V14.8Z"
        fill="currentColor"
      />
    </svg>
  );
}
