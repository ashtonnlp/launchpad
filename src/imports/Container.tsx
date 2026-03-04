import svgPaths from "./svg-pegag8jpx6";

function Container1() {
  return <div className="bg-[#1b3a8f] h-[6px] shrink-0 w-full" data-name="Container" />;
}

function Icon() {
  return (
    <div className="relative shrink-0 size-[20px]" data-name="Icon">
      <svg className="absolute block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 20 20">
        <g id="Icon">
          <path d="M11.6667 3.41667L10 5" id="Vector" stroke="var(--stroke-0, #1B3A8F)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.66667" />
          <path d="M4.25 6.66667L1.83333 6" id="Vector_2" stroke="var(--stroke-0, #1B3A8F)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.66667" />
          <path d="M5 10L3.41667 11.6667" id="Vector_3" stroke="var(--stroke-0, #1B3A8F)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.66667" />
          <path d="M6 1.83333L6.66667 4.25" id="Vector_4" stroke="var(--stroke-0, #1B3A8F)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.66667" />
          <path d={svgPaths.pa04ca80} id="Vector_5" stroke="var(--stroke-0, #1B3A8F)" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.66667" />
        </g>
      </svg>
    </div>
  );
}

function Container4() {
  return (
    <div className="bg-[rgba(27,58,143,0.1)] relative rounded-[16px] shrink-0 size-[40px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex items-center justify-center relative size-full">
        <Icon />
      </div>
    </div>
  );
}

function Text1() {
  return <div className="absolute bg-[#fe9a00] left-[8px] rounded-[33554400px] size-[6px] top-[6.5px]" data-name="Text" />;
}

function Text() {
  return (
    <div className="absolute bg-[#fffbeb] border border-[#fee685] border-solid h-[21px] left-0 rounded-[10px] top-0 w-[88.844px]" data-name="Text">
      <Text1 />
      <p className="absolute font-['Plus_Jakarta_Sans:SemiBold',sans-serif] font-semibold leading-[15px] left-[18px] text-[#bb4d00] text-[10px] top-[2px]">Draft on Test</p>
    </div>
  );
}

function Text3() {
  return <div className="absolute bg-[#00bc7d] left-[8px] rounded-[33554400px] size-[6px] top-[6.5px]" data-name="Text" />;
}

function Text2() {
  return (
    <div className="absolute bg-[#ecfdf5] border border-[#a4f4cf] border-solid h-[21px] left-[94.84px] rounded-[10px] top-0 w-[117.391px]" data-name="Text">
      <Text3 />
      <p className="absolute font-['Plus_Jakarta_Sans:SemiBold',sans-serif] font-semibold leading-[15px] left-[18px] text-[#007a55] text-[10px] top-[2px]">Live on Production</p>
    </div>
  );
}

function Container5() {
  return (
    <div className="h-[21px] relative shrink-0 w-[212.234px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <Text />
        <Text2 />
      </div>
    </div>
  );
}

function Container3() {
  return (
    <div className="content-stretch flex h-[40px] items-center justify-between relative shrink-0 w-[362.328px]" data-name="Container">
      <Container4 />
      <Container5 />
    </div>
  );
}

function Heading() {
  return (
    <div className="h-[21px] overflow-clip relative shrink-0 w-[362.328px]" data-name="Heading 3">
      <p className="absolute font-['Plus_Jakarta_Sans:Bold',sans-serif] font-bold leading-[21px] left-0 text-[#0f172a] text-[15px] top-0">Hoot Helper Engagement</p>
    </div>
  );
}

function Paragraph() {
  return (
    <div className="h-[39px] overflow-clip relative shrink-0 w-[362.328px]" data-name="Paragraph">
      <p className="absolute font-['Plus_Jakarta_Sans:Regular',sans-serif] font-normal leading-[19.5px] left-0 text-[#64748b] text-[12px] top-[-1px] w-[336px] whitespace-pre-wrap">Tracks how many times users have accesed the Hoot Helper chatbot.</p>
    </div>
  );
}

function Frame() {
  return (
    <div className="content-stretch flex flex-col gap-[8px] items-start relative shrink-0">
      <Heading />
      <Paragraph />
    </div>
  );
}

function Icon1() {
  return (
    <div className="relative shrink-0 size-[12px]" data-name="Icon">
      <svg className="absolute block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g id="Icon">
          <path d="M2 4.5H10" id="Vector" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2 7.5H10" id="Vector_2" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 1.5L4 10.5" id="Vector_3" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 1.5L7 10.5" id="Vector_4" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

function Text4() {
  return (
    <div className="flex-[1_0_0] h-[15px] min-h-px min-w-px relative" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Plus_Jakarta_Sans:Bold',sans-serif] font-bold leading-[15px] left-0 text-[#64748b] text-[10px] top-0 tracking-[0.5px] uppercase">Total</p>
      </div>
    </div>
  );
}

function Container8() {
  return (
    <div className="flex-[1_0_0] h-[15px] min-h-px min-w-px relative" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[4px] items-center relative size-full">
        <Icon1 />
        <Text4 />
      </div>
    </div>
  );
}

function Text5() {
  return (
    <div className="h-[20px] relative shrink-0 w-[16.813px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Plus_Jakarta_Sans:Bold',sans-serif] font-bold leading-[20px] left-0 text-[#0f172a] text-[14px] top-0">13</p>
      </div>
    </div>
  );
}

function Container7() {
  return (
    <div className="h-[20px] relative shrink-0 w-[74.391px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[8px] items-center relative size-full">
        <Container8 />
        <Text5 />
      </div>
    </div>
  );
}

function Container9() {
  return <div className="bg-[#e2e8f0] h-[16px] shrink-0 w-px" data-name="Container" />;
}

function Icon2() {
  return (
    <div className="relative shrink-0 size-[12px]" data-name="Icon">
      <svg className="absolute block size-full" fill="none" preserveAspectRatio="none" viewBox="0 0 12 12">
        <g id="Icon">
          <path d={svgPaths.p38fdee00} id="Vector" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p13058e80} id="Vector_2" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p3b81ea80} id="Vector_3" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
          <path d={svgPaths.p3b3a5000} id="Vector_4" stroke="var(--stroke-0, #64748B)" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
    </div>
  );
}

function Text6() {
  return (
    <div className="flex-[1_0_0] h-[15px] min-h-px min-w-px relative" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Plus_Jakarta_Sans:Bold',sans-serif] font-bold leading-[15px] left-0 text-[#64748b] text-[10px] top-0 tracking-[0.5px] uppercase">Unique</p>
      </div>
    </div>
  );
}

function Container11() {
  return (
    <div className="flex-[1_0_0] h-[15px] min-h-px min-w-px relative" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[4px] items-center relative size-full">
        <Icon2 />
        <Text6 />
      </div>
    </div>
  );
}

function Text7() {
  return (
    <div className="h-[20px] relative shrink-0 w-[8.406px]" data-name="Text">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid relative size-full">
        <p className="absolute font-['Plus_Jakarta_Sans:Bold',sans-serif] font-bold leading-[20px] left-0 text-[#0f172a] text-[14px] top-0">2</p>
      </div>
    </div>
  );
}

function Container10() {
  return (
    <div className="h-[20px] relative shrink-0 w-[74.703px]" data-name="Container">
      <div className="bg-clip-padding border-0 border-[transparent] border-solid content-stretch flex gap-[8px] items-center relative size-full">
        <Container11 />
        <Text7 />
      </div>
    </div>
  );
}

function Container6() {
  return (
    <div className="content-stretch flex gap-[16px] h-[20px] items-center relative shrink-0" data-name="Container">
      <Container7 />
      <Container9 />
      <Container10 />
    </div>
  );
}

function Frame1() {
  return (
    <div className="content-stretch flex items-center pt-[12px] relative shrink-0 w-full">
      <div aria-hidden="true" className="absolute border-[rgba(226,232,240,0.5)] border-solid border-t inset-0 pointer-events-none" />
      <Container6 />
    </div>
  );
}

function Container2() {
  return (
    <div className="relative shrink-0 w-full" data-name="Container">
      <div className="content-stretch flex flex-col gap-[12px] items-start p-[20px] relative w-full">
        <Container3 />
        <Frame />
        <Frame1 />
      </div>
    </div>
  );
}

export default function Container() {
  return (
    <div className="bg-white relative rounded-[16px] size-full" data-name="Container">
      <div className="content-stretch flex flex-col items-start overflow-clip p-px relative rounded-[inherit] size-full">
        <Container1 />
        <Container2 />
      </div>
      <div aria-hidden="true" className="absolute border border-[#e2e8f0] border-solid inset-0 pointer-events-none rounded-[16px] shadow-[0px_1px_3px_0px_rgba(0,0,0,0.1),0px_1px_2px_-1px_rgba(0,0,0,0.1)]" />
    </div>
  );
}