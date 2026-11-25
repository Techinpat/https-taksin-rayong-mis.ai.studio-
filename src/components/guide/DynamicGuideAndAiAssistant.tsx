import React, { useState, useCallback } from 'react';
import { AutoDiscoveryInteractiveTour } from './AutoDiscoveryInteractiveTour.tsx';
import { FloatingAiHelpChatbot } from './FloatingAiHelpChatbot.tsx';
import { FloatingVoiceMic } from '../VoiceInputAssistant.tsx';
import type { DynamicExternalModuleInput } from '../../config/manualRegistry.js';

export interface DynamicGuideAndAiAssistantProps {
  activeModuleId: string;
  userRole?: string;
  userName?: string;
  dynamicExternalModules?: DynamicExternalModuleInput[];
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

/**
 * Standalone Wrapper สำหรับฝังระบบ Dynamic Interactive User Guide & In-App AI Assistant
 * สามารถนำไปวางในไฟล์หลักเพียง 1 บรรทัดโดยไม่กระทบ Logic หรือโครงสร้างโค้ดเดิม
 */
export const DynamicGuideAndAiAssistant: React.FC<
  DynamicGuideAndAiAssistantProps
> = ({
  activeModuleId,
  userRole = 'USER',
  userName = 'ผู้ใช้งาน',
  dynamicExternalModules = [],
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  const handleAskAiAssistant = useCallback((suggestedQuestion?: string) => {
    if (suggestedQuestion) {
      setPendingPrompt(suggestedQuestion);
    }
    setIsChatOpen(true);
  }, []);

  const handleExternalTriggerConsumed = useCallback(() => {
    setPendingPrompt(null);
  }, []);

  return (
    <>
      <AutoDiscoveryInteractiveTour
        activeModuleId={activeModuleId}
        dynamicExternalModules={dynamicExternalModules}
        onAskAiAssistant={handleAskAiAssistant}
      />

      {/* Unified Bottom-Right Floating Stack: Voice Language + Voice Mic + AI Guide Assistant */}
      <div
        data-guide-internal-ui="true"
        className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2 print:hidden"
      >
        <FloatingVoiceMic onShowToast={onShowToast} docked />
        <FloatingAiHelpChatbot
          activeModuleId={activeModuleId}
          userRole={userRole}
          userName={userName}
          dynamicExternalModules={dynamicExternalModules}
          isOpen={isChatOpen}
          onOpenChange={setIsChatOpen}
          externalTriggerPrompt={pendingPrompt}
          onExternalTriggerConsumed={handleExternalTriggerConsumed}
          docked
        />
      </div>
    </>
  );
};
