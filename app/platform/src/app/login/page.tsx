"use client";

import { Button } from "@/components/ui/button";
import { $api } from "@/lib/orpc";
import { SpinnerIcon } from "@phosphor-icons/react";
import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { redirect } from "next/navigation";
import { useState } from "react";

export default function TestPage() {
  const auth = useMutation($api.auth.login.mutationOptions({}));
  const [loading, setLoading] = useState(false);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background flex-col gap-6">
      <Image src={"/amazon.png"} width={100} height={100} alt="Amazon Logo" />
      <Button
        size="lg"
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          const data = await auth.mutateAsync({});
          redirect(data.url);
        }}
      >
        {loading ? <SpinnerIcon className="animate-spin" size={20} /> : "Login"}
      </Button>
    </div>
  );
}
