import React from "react";
import { useForm, Controller } from "react-hook-form";
import Image from "next/image";
import twofa from "~/assets/images/TwoFA.png";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
  Divider,
  Box,
  IconButton,
  TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import toast from "react-hot-toast";
import MuiButton from "./common/Button";

interface FormData {
  twoFactorCode: string;
}

interface TwoFactorAuthenticationProps {
  close: () => void;
  submitData: (data: FormData) => void;
  loading?: boolean;
  twofaQR: string;
  /** Base32 secret, shown only during first-time setup for manual entry. */
  setupKey?: string;
}

/** "ABCDEFGHIJKLMNOP" -> "ABCD EFGH IJKL MNOP" for easier typing. */
const formatSetupKey = (key: string) => key.replace(/(.{4})(?=.)/g, "$1 ");

const TwoFactorAuthentication: React.FC<TwoFactorAuthenticationProps> = ({
  close,
  submitData,
  loading,
  twofaQR,
  setupKey,
}) => {
  const { handleSubmit, control } = useForm<FormData>();

  const onSubmit = (data: FormData) => {
    submitData(data);
  };

  return (
    <Dialog open onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Typography variant="h6">Authorize action with 2FA</Typography>
        <IconButton
          aria-label="close"
          onClick={close}
          sx={{
            position: "absolute",
            right: 8,
            top: 8,
            color: (theme) => theme.palette.grey[500],
          }}
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <Divider />
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent>
          <Box
            display="flex"
            alignItems="center"
            justifyContent={setupKey ? "center" : "space-between"}
          >
            {!setupKey && (
              <Image
                width={160}
                height={100}
                alt="Two-factor Authentication"
                src={twofa}
              />
            )}
            <Box
              ml={setupKey ? 0 : 6}
              display="flex"
              flexDirection="column"
              alignItems="center"
            >
              {twofaQR ? (
                <Image
                  height={setupKey ? 240 : 150}
                  width={setupKey ? 240 : 150}
                  alt="Two-factor Authentication QR Code"
                  src={twofaQR}
                  unoptimized
                  style={{ imageRendering: "pixelated", background: "#fff" }}
                />
              ) : (
                "Loading..."
              )}
              {setupKey && (
                <Box mt={2} textAlign="center" maxWidth={280}>
                  <Typography variant="body2" color="text.secondary">
                    Can&apos;t scan? In Google Authenticator choose
                    &quot;Enter a setup key&quot; and type this key:
                  </Typography>
                  <Box
                    mt={1}
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    gap={1}
                  >
                    <Typography
                      component="code"
                      data-testid="2fa-setup-key"
                      sx={{
                        fontFamily: "monospace",
                        fontSize: 16,
                        fontWeight: 600,
                        letterSpacing: 1,
                        wordBreak: "break-all",
                      }}
                    >
                      {formatSetupKey(setupKey)}
                    </Typography>
                    <IconButton
                      size="small"
                      aria-label="Copy setup key"
                      onClick={() => {
                        void navigator.clipboard
                          ?.writeText(setupKey)
                          .then(() => toast.success("Setup key copied"));
                      }}
                    >
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </Box>
                </Box>
              )}
              <Box mt={2}>
                <Controller
                  name="twoFactorCode"
                  control={control}
                  defaultValue=""
                  rules={{ required: "Two-Factor code is required" }}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      size="small"
                      placeholder={
                        "Enter your  2FA code to authorize this action"
                      }
                      variant="outlined"
                      fullWidth
                      error={!!fieldState.error}
                      helperText={
                        fieldState.error ? fieldState.error.message : null
                      }
                    />
                  )}
                />
              </Box>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <MuiButton onClick={close} title="Cancel" />
          <MuiButton
            className="btn-solid"
            title="Continue"
            loading={loading}
            onClick={handleSubmit(onSubmit)}
          />
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default TwoFactorAuthentication;
