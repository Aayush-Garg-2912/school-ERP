"use client";

import React, { useEffect } from "react";
import { Card, Result, Button, Typography } from "antd";
import { LockOutlined, CrownOutlined } from "@ant-design/icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

const { Text } = Typography;

export default function RegisterChairmanRestrictedPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user?.role === "super_admin") {
      router.replace("/dashboard/super-admin");
    }
  }, [user, loading, router]);

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f172a 0%, #1e3a8a 50%, #0284c7 100%)",
        padding: "24px",
      }}
    >
      <Card
        style={{
          width: "100%",
          maxWidth: 520,
          borderRadius: 16,
          boxShadow: "0 20px 40px rgba(0,0,0,0.25)",
        }}
      >
        <Result
          status="403"
          icon={<LockOutlined style={{ color: "#1677ff" }} />}
          title="School Registration Restricted"
          subTitle={
            <div>
              <Text type="secondary">
                Public school self-registration is disabled. Only the{" "}
                <Text strong>Platform Super Admin</Text> can create new schools and provision school administrative accounts.
              </Text>
            </div>
          }
          extra={
            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/login">
                <Button type="primary" size="large">
                  Go to Portal Login
                </Button>
              </Link>
              {user?.role === "super_admin" && (
                <Link href="/dashboard/super-admin">
                  <Button size="large" icon={<CrownOutlined />}>
                    Open Super Admin Console
                  </Button>
                </Link>
              )}
            </div>
          }
        />
      </Card>
    </div>
  );
}
