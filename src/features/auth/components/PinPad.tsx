import React from 'react';
import { motion } from 'motion/react';
import { Delete } from 'lucide-react';

interface PinPadProps {
  onPinChange: (pin: string) => void;
  pin: string;
  maxLength?: number;
  /** Shorter keys so the whole pad fits under a form on a small phone (login page). */
  compact?: boolean;
}

const PinPad: React.FC<PinPadProps> = ({ onPinChange, pin, maxLength = 6, compact = false }) => {
  const handleNumberClick = (num: string) => {
    if (pin.length < maxLength) {
      onPinChange(pin + num);
    }
  };

  const handleDelete = () => {
    onPinChange(pin.slice(0, -1));
  };

  const numbers = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'delete'];

  return (
    <div className={`grid grid-cols-3 mx-auto ${compact ? 'gap-2 max-w-[280px]' : 'gap-3 max-w-[320px]'}`}>
      {numbers.map((num, index) => {
        if (num === '') return <div key={`empty-${index}`} />;
        
        if (num === 'delete') {
          return (
            <motion.button
              key="delete"
              whileTap={{ scale: 0.9 }}
              onClick={handleDelete}
              aria-label="Delete last digit"
              className={`${compact ? 'h-14 w-full' : 'w-20 h-20'} flex items-center justify-center text-label-3 hover:text-alert-text hover:bg-alert/5 rounded-[24px] transition-all`}
            >
              <Delete size={compact ? 26 : 32} strokeWidth={1} />
            </motion.button>
          );
        }

        return (
          <motion.button
            key={num}
            type="button"
            whileTap={{ scale: 0.92 }}
            onClick={() => handleNumberClick(num)}
            className={`${compact ? 'h-14 w-full rounded-ff' : 'size-20 rounded-full'} flex items-center justify-center bg-fill text-2xl font-display font-normal leading-none text-label active:bg-fill-strong`}
          >
            {num}
          </motion.button>
        );
      })}
    </div>
  );
};

export default PinPad;
