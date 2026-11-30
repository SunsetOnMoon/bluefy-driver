import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

interface StatusPillProps {
  label: string;
  color: string;
}

/** Status.kt: рамка 1dp, радиус 4dp, textMedium. */
export default function StatusPill({ label, color }: StatusPillProps) {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        border: `1px solid ${color}`,
        borderRadius: '4px',
        px: '28px',
        py: '6px',
      }}
    >
      <Typography
        variant="body2"
        sx={{ color, fontWeight: 500, lineHeight: '20px', whiteSpace: 'nowrap' }}
      >
        {label}
      </Typography>
    </Box>
  );
}
