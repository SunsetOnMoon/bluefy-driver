import SvgIcon, { type SvgIconProps } from '@mui/material/SvgIcon';
import type { RouteLetter } from './types';

/* Иконки перенесены из app/src/main/res/drawable (vector pathData). */

export function LockIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="currentColor"
        d="M12,3C14.76,3 17,4.92 17,7.286V9H18C19.1,9 20,9.771 20,10.714V19.286C20,20.229 19.1,21 18,21H6C4.9,21 4,20.229 4,19.286V10.714C4,9.771 4.9,9 6,9H7V7.286C7,4.92 9.24,3 12,3ZM12,13C10.895,13 10,13.895 10,15C10,16.105 10.895,17 12,17C13.105,17 14,16.105 14,15C14,13.895 13.105,13 12,13ZM12,4.714C10.34,4.714 9,5.863 9,7.286V9H15V7.286C15,5.863 13.66,4.714 12,4.714Z"
      />
    </SvgIcon>
  );
}

export function UnlockIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M7.565,4.343C8.063,2.422 9.86,1 12,1C14.525,1 16.571,2.979 16.571,5.421V8.737M6.286,22H17.714C18.977,22 20,21.01 20,19.789V10.947C20,9.727 18.977,8.737 17.714,8.737H6.286C5.023,8.737 4,9.727 4,10.947V19.789C4,21.01 5.023,22 6.286,22Z"
      />
      <circle cx="12" cy="15" r="1.438" fill="currentColor" />
    </SvgIcon>
  );
}

export function IdIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="currentColor"
        d="M6,2L18,2A4,4 0,0 1,22 6L22,18A4,4 0,0 1,18 22L6,22A4,4 0,0 1,2 18L2,6A4,4 0,0 1,6 2z"
      />
      <path fill="#ffffff" d="M8.639,7.734V16.266H7.168V7.734H8.639Z" />
      <path
        fill="#ffffff"
        d="M12.945,16.266H11.123L11.135,15.1H12.945C13.473,15.1 13.914,14.984 14.269,14.754C14.629,14.523 14.898,14.193 15.078,13.764C15.262,13.334 15.354,12.822 15.354,12.229V11.766C15.354,11.305 15.301,10.896 15.195,10.541C15.094,10.186 14.941,9.887 14.738,9.645C14.539,9.402 14.293,9.219 14,9.094C13.711,8.969 13.377,8.906 12.998,8.906H11.088V7.734H12.998C13.564,7.734 14.082,7.83 14.551,8.021C15.019,8.209 15.424,8.48 15.764,8.836C16.107,9.191 16.371,9.617 16.555,10.113C16.738,10.609 16.83,11.164 16.83,11.777V12.229C16.83,12.842 16.738,13.396 16.555,13.893C16.371,14.389 16.107,14.814 15.764,15.17C15.42,15.521 15.01,15.793 14.533,15.984C14.061,16.172 13.531,16.266 12.945,16.266ZM11.938,7.734V16.266H10.467V7.734H11.938Z"
      />
    </SvgIcon>
  );
}

export function AvatarIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path fill="currentColor" d="M12,8m-4,0a4,4 0,1 1,8 0a4,4 0,1 1,-8 0" />
      <path
        fill="currentColor"
        d="M5.338,17.321C5.999,14.527 8.772,13 11.643,13H12.357C15.228,13 18.001,14.527 18.662,17.321C18.79,17.861 18.892,18.427 18.949,19.002C19.004,19.551 18.552,20 18,20H6C5.448,20 4.996,19.551 5.051,19.002C5.108,18.427 5.21,17.861 5.338,17.321Z"
      />
    </SvgIcon>
  );
}

const PIN_PATH =
  'M12,21C12,21 18.75,14.603 18.75,9.75C18.75,6.022 15.728,3 12,3C8.272,3 5.25,6.022 5.25,9.75C5.25,14.603 12,21 12,21Z';

const PIN_LETTER_PATH: Record<Exclude<RouteLetter, 'INTER'>, string> = {
  A: 'M12.145,8.026L10.403,13H9L11.38,7H12.273L12.145,8.026ZM13.592,13L11.846,8.026L11.705,7H12.607L15,13H13.592ZM13.513,10.767V11.735H10.13V10.767H13.513Z',
  B: 'M12.105,10.367H10.724L10.717,9.518H11.876C12.081,9.518 12.248,9.489 12.379,9.431C12.509,9.371 12.606,9.284 12.67,9.172C12.737,9.056 12.77,8.916 12.77,8.751C12.77,8.565 12.738,8.413 12.674,8.298C12.613,8.183 12.515,8.099 12.382,8.047C12.252,7.995 12.083,7.968 11.876,7.968H11.108V13H10V7H11.876C12.189,7 12.469,7.033 12.715,7.099C12.963,7.165 13.174,7.265 13.346,7.4C13.519,7.534 13.65,7.705 13.741,7.911C13.833,8.114 13.878,8.356 13.878,8.636C13.878,8.883 13.828,9.111 13.727,9.32C13.628,9.529 13.472,9.699 13.258,9.831C13.046,9.963 12.769,10.036 12.427,10.05L12.105,10.367ZM12.057,13H10.421L10.853,12.036H12.057C12.252,12.036 12.411,12.001 12.534,11.933C12.657,11.861 12.748,11.765 12.807,11.644C12.866,11.523 12.896,11.385 12.896,11.228C12.896,11.052 12.869,10.9 12.814,10.771C12.763,10.642 12.679,10.543 12.563,10.474C12.448,10.403 12.295,10.367 12.105,10.367H11.038L11.045,9.518H12.375L12.63,9.852C12.957,9.846 13.221,9.911 13.42,10.045C13.622,10.177 13.769,10.349 13.86,10.56C13.953,10.772 14,10.999 14,11.24C14,11.625 13.925,11.949 13.775,12.213C13.625,12.474 13.404,12.67 13.114,12.802C12.825,12.934 12.473,13 12.057,13Z',
};

export function RoutePinIcon({
  letter,
  ...props
}: SvgIconProps & { letter: RouteLetter }) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path fill="currentColor" d={PIN_PATH} />
      {letter === 'INTER' ? (
        <circle cx="12" cy="9.75" r="1.6" fill="#ffffff" />
      ) : (
        <path fill="#ffffff" d={PIN_LETTER_PATH[letter]} />
      )}
    </SvgIcon>
  );
}

export function TruckIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.952,5C2.427,5 2,5.433 2,5.966V15.621C2,16.154 2.427,16.586 2.952,16.586H4.068C4.46,15.461 5.518,14.655 6.762,14.655C8.006,14.655 9.065,15.461 9.456,16.586H14.544C14.935,15.461 15.994,14.655 17.238,14.655C18.482,14.655 19.541,15.461 19.932,16.586H22V12.45C22,12.313 21.971,12.177 21.915,12.051L20.309,8.463C20.155,8.118 19.815,7.897 19.442,7.897H15.333V5H2.952ZM16.286,8.862H19.262L20.571,11.759V12.724H16.286V8.862ZM8.19,17.552C8.19,18.351 7.55,19 6.762,19C5.973,19 5.333,18.351 5.333,17.552C5.333,16.752 5.973,16.103 6.762,16.103C7.55,16.103 8.19,16.752 8.19,17.552ZM18.667,17.552C18.667,18.351 18.027,19 17.238,19C16.449,19 15.809,18.351 15.809,17.552C15.809,16.752 16.449,16.103 17.238,16.103C18.027,16.103 18.667,16.752 18.667,17.552Z"
      />
    </SvgIcon>
  );
}

export function FasteningIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="currentColor"
        d="M13.055,6.164V4.055C13.055,3.472 12.583,3 12,3C11.417,3 10.945,3.472 10.945,4.055V6.164C10.945,6.747 11.417,7.219 12,7.219C12.583,7.219 13.055,6.747 13.055,6.164Z"
      />
      <path
        fill="currentColor"
        d="M8.836,9.329C8.836,9.223 8.846,9.107 8.857,9.002C8.498,9.561 8.309,10.215 8.309,10.911C8.309,12.95 9.968,14.602 12,14.602C14.03,14.602 15.691,12.951 15.691,10.911C15.691,10.215 15.502,9.561 15.143,9.002C15.153,9.107 15.164,9.223 15.164,9.329C15.164,11.08 13.751,12.493 12,12.493C10.249,12.493 8.836,11.08 8.836,9.329Z"
      />
      <path
        fill="currentColor"
        d="M16.746,20.473C16.746,20.764 16.982,21 17.273,21H18.328C18.619,21 18.855,20.764 18.855,20.473V14.84C18.32,15.771 17.6,16.58 16.746,17.223V20.473Z"
      />
      <path
        fill="currentColor"
        d="M5.145,20.472C5.145,20.768 5.377,21 5.672,21H6.727C7.022,21 7.254,20.768 7.254,20.472C7.254,20.309 7.254,10.69 7.254,10.91C7.254,9.079 8.312,7.429 9.949,6.639C9.914,6.486 9.891,6.328 9.891,6.164V4.4C7.01,5.334 5.145,7.997 5.145,10.91V20.472Z"
      />
      <path
        fill="currentColor"
        d="M14.109,6.166C14.109,6.333 14.085,6.494 14.048,6.65C15.637,7.418 16.746,9.033 16.746,10.912C16.746,13.528 14.616,15.658 12,15.658C10.513,15.658 9.173,14.962 8.309,13.886V16.692C9.374,17.367 10.639,17.767 12,17.767C15.786,17.767 18.855,14.698 18.855,10.912C18.855,7.862 16.863,5.281 14.109,4.391V6.166Z"
      />
    </SvgIcon>
  );
}

export function LogoutIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.353,16.2V18.3C9.353,18.857 9.576,19.391 9.973,19.785C10.37,20.178 10.909,20.4 11.471,20.4L18.882,20.4C19.444,20.4 19.983,20.178 20.38,19.785C20.777,19.391 21,18.857 21,18.3L21,5.7C21,5.143 20.777,4.609 20.38,4.215C19.983,3.821 19.444,3.6 18.882,3.6L11.471,3.6C10.909,3.6 10.37,3.821 9.973,4.215C9.576,4.609 9.353,5.143 9.353,5.7V7.8M15.706,12L3,12M3,12L6.176,15.15M3,12L6.176,8.85"
      />
    </SvgIcon>
  );
}

export function CloseIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        d="M6,6L18,18M18,6L6,18"
      />
    </SvgIcon>
  );
}

export function QrIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4,9V6C4,4.9 4.9,4 6,4H9M15,4H18C19.1,4 20,4.9 20,6V9M20,15V18C20,19.1 19.1,20 18,20H15M9,20H6C4.9,20 4,19.1 4,18V15"
      />
      <rect x="7" y="7" width="4" height="4" rx="1" fill="currentColor" />
      <rect x="13" y="13" width="4" height="4" rx="1" fill="currentColor" />
      <rect x="13" y="7" width="2" height="2" rx="0.5" fill="currentColor" />
      <rect x="7" y="14" width="2" height="2" rx="0.5" fill="currentColor" />
    </SvgIcon>
  );
}

export function EyeIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M2.5,12C4.6,7.9 7.9,5.5 12,5.5C16.1,5.5 19.4,7.9 21.5,12C19.4,16.1 16.1,18.5 12,18.5C7.9,18.5 4.6,16.1 2.5,12Z"
      />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </SvgIcon>
  );
}

export function EyeOffIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4,4L20,20M9.9,5.8C10.6,5.6 11.3,5.5 12,5.5C16.1,5.5 19.4,7.9 21.5,12C20.8,13.5 19.9,14.7 18.8,15.7M6.2,7.4C4.7,8.6 3.4,10.1 2.5,12C4.6,16.1 7.9,18.5 12,18.5C13.4,18.5 14.8,18.2 16,17.6"
      />
    </SvgIcon>
  );
}

export function SuccessIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M22,11.08V12C21.999,14.156 21.301,16.255 20.009,17.982C18.718,19.709 16.903,20.972 14.835,21.584C12.767,22.195 10.557,22.122 8.534,21.375C6.512,20.627 4.785,19.246 3.611,17.437C2.437,15.628 1.88,13.488 2.022,11.336C2.164,9.185 2.997,7.136 4.398,5.497C5.799,3.858 7.693,2.715 9.796,2.24C11.9,1.765 14.1,1.982 16.07,2.86"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M22,4L12,14.01L9,11.01"
      />
    </SvgIcon>
  );
}

export function ErrorIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M10.29,3.86L1.82,18C1.65,18.3 1.55,18.65 1.55,19C1.55,19.34 1.64,19.69 1.82,19.99C1.99,20.29 2.24,20.55 2.54,20.72C2.84,20.9 3.18,21 3.53,21H20.47C20.82,21 21.16,20.9 21.46,20.72C21.76,20.55 22.01,20.29 22.19,19.99C22.36,19.69 22.45,19.34 22.45,19C22.45,18.65 22.36,18.3 22.18,18L13.71,3.86C13.53,3.57 13.28,3.32 12.98,3.15C12.68,2.99 12.34,2.9 12,2.9C11.66,2.9 11.32,2.99 11.02,3.15C10.72,3.32 10.47,3.57 10.29,3.86Z"
      />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        d="M12,9V13M12,17H12.01"
      />
    </SvgIcon>
  );
}

export function InfoIcon(props: SvgIconProps) {
  return (
    <SvgIcon viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        d="M12,16V12M12,8H12.01"
      />
    </SvgIcon>
  );
}
