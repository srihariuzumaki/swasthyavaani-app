import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle } from "lucide-react";

interface DisclaimerModalProps {
  open: boolean;
  onAgree: () => void;
}

const DisclaimerModal = ({ open, onAgree }: DisclaimerModalProps) => {
  const [agreed, setAgreed] = useState(false);

  const handleAgree = () => {
    if (agreed) {
      localStorage.setItem("hasAgreedToDisclaimer", "true");
      onAgree();
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <AlertCircle className="h-6 w-6 text-primary" aria-hidden="true" />
            Important Disclaimer
          </DialogTitle>
          <DialogDescription className="pt-4">
            <div className="space-y-3 text-[0.975rem] leading-relaxed text-foreground/85">
              <p>
                This app is made for <strong>informational purposes only</strong>. 
                The information provided here should not be used as a substitute for 
                professional medical advice, diagnosis, or treatment.
              </p>
              <p>
                Always seek the advice of your physician or other qualified health provider 
                with any questions you may have regarding a medical condition or medication. 
                Never disregard professional medical advice or delay in seeking it because 
                of something you have read in this app.
              </p>
              <p>
                <strong>Do not make final decisions</strong> about your health or medications 
                solely by referring to this app. Always consult a qualified healthcare professional 
                before starting, stopping, or changing any medication.
              </p>
            </div>
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-3 rounded-xl bg-muted p-4">
          <Checkbox
            id="agree"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
            className="mt-0.5 h-5 w-5"
          />
          <label
            htmlFor="agree"
            className="text-[0.95rem] font-medium leading-snug peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
          >
            I understand and agree to the terms above. I acknowledge that this app is for 
            informational purposes only and I will consult a healthcare professional before 
            making any medical decisions.
          </label>
        </div>
        <DialogFooter>
          <Button
            onClick={handleAgree}
            disabled={!agreed}
            size="lg"
            className="w-full"
          >
            I Agree
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DisclaimerModal;

