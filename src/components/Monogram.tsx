/**
 * Dressmate's DP monogram: a bold D with a P drawn inside it (the P shares the D's upright).
 * The same shapes make the app icon, the splash and this animated version for the opening screen.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fonts } from '@/theme';

const D_PATH = 'M290.0 200.0 L500.0 200.0 L508.7 200.1 L517.2 200.4 L525.7 200.9 L534.0 201.6 L542.3 202.4 L550.4 203.5 L558.4 204.7 L566.4 206.2 L574.2 207.8 L581.9 209.6 L589.5 211.6 L597.0 213.8 L604.3 216.1 L611.6 218.7 L618.7 221.4 L625.7 224.3 L632.6 227.4 L639.4 230.6 L646.0 234.1 L652.5 237.7 L658.9 241.4 L665.1 245.4 L671.3 249.5 L677.2 253.8 L683.1 258.2 L688.8 262.8 L694.4 267.6 L699.8 272.6 L705.1 277.7 L710.2 282.9 L715.3 288.4 L720.1 293.9 L724.8 299.7 L729.4 305.6 L733.8 311.6 L738.0 317.8 L742.1 324.2 L746.1 330.7 L749.9 337.4 L753.5 344.2 L756.9 351.2 L760.2 358.3 L763.4 365.5 L766.4 372.9 L769.2 380.5 L771.8 388.2 L774.3 396.0 L776.5 404.0 L778.7 412.1 L780.6 420.3 L782.4 428.7 L784.0 437.2 L785.4 445.8 L786.6 454.6 L787.6 463.5 L788.5 472.6 L789.1 481.7 L789.6 491.0 L789.9 500.5 L790.0 510.0 L789.9 519.5 L789.6 529.0 L789.1 538.3 L788.5 547.4 L787.6 556.5 L786.6 565.4 L785.4 574.2 L784.0 582.8 L782.4 591.3 L780.6 599.7 L778.7 607.9 L776.5 616.0 L774.3 624.0 L771.8 631.8 L769.2 639.5 L766.4 647.1 L763.4 654.5 L760.2 661.7 L756.9 668.8 L753.5 675.8 L749.9 682.6 L746.1 689.3 L742.1 695.8 L738.0 702.2 L733.8 708.4 L729.4 714.4 L724.8 720.3 L720.1 726.1 L715.3 731.6 L710.2 737.1 L705.1 742.3 L699.8 747.4 L694.4 752.4 L688.8 757.2 L683.1 761.8 L677.2 766.2 L671.3 770.5 L665.1 774.6 L658.9 778.6 L652.5 782.3 L646.0 785.9 L639.4 789.4 L632.6 792.6 L625.7 795.7 L618.7 798.6 L611.6 801.3 L604.3 803.9 L597.0 806.2 L589.5 808.4 L581.9 810.4 L574.2 812.2 L566.4 813.8 L558.4 815.3 L550.4 816.5 L542.3 817.6 L534.0 818.4 L525.7 819.1 L517.2 819.6 L508.7 819.9 L500.0 820.0 L290.0 820.0 Z M399.0 300.0 L521.2 300.0 L526.3 300.1 L531.2 300.3 L536.2 300.6 L541.0 301.1 L545.8 301.6 L550.6 302.4 L555.2 303.2 L559.8 304.2 L564.4 305.3 L568.9 306.5 L573.3 307.9 L577.7 309.3 L581.9 310.9 L586.2 312.7 L590.3 314.5 L594.4 316.5 L598.4 318.5 L602.3 320.8 L606.2 323.1 L610.0 325.5 L613.7 328.1 L617.3 330.7 L620.9 333.5 L624.4 336.4 L627.8 339.4 L631.1 342.6 L634.3 345.8 L637.5 349.1 L640.6 352.6 L643.6 356.2 L646.5 359.9 L649.3 363.6 L652.1 367.5 L654.7 371.5 L657.3 375.6 L659.8 379.8 L662.1 384.1 L664.4 388.6 L666.6 393.1 L668.7 397.7 L670.8 402.4 L672.7 407.2 L674.5 412.1 L676.2 417.1 L677.9 422.3 L679.4 427.5 L680.8 432.8 L682.2 438.2 L683.4 443.7 L684.5 449.2 L685.6 454.9 L686.5 460.7 L687.3 466.5 L688.0 472.5 L688.6 478.5 L689.1 484.6 L689.5 490.9 L689.8 497.1 L689.9 503.5 L690.0 510.0 L689.9 516.5 L689.8 522.9 L689.5 529.1 L689.1 535.4 L688.6 541.5 L688.0 547.5 L687.3 553.5 L686.5 559.3 L685.6 565.1 L684.5 570.8 L683.4 576.3 L682.2 581.8 L680.8 587.2 L679.4 592.5 L677.9 597.7 L676.2 602.9 L674.5 607.9 L672.7 612.8 L670.8 617.6 L668.7 622.3 L666.6 626.9 L664.4 631.4 L662.1 635.9 L659.8 640.2 L657.3 644.4 L654.7 648.5 L652.1 652.5 L649.3 656.4 L646.5 660.1 L643.6 663.8 L640.6 667.4 L637.5 670.9 L634.3 674.2 L631.1 677.4 L627.8 680.6 L624.4 683.6 L620.9 686.5 L617.3 689.3 L613.7 691.9 L610.0 694.5 L606.2 696.9 L602.3 699.2 L598.4 701.5 L594.4 703.5 L590.3 705.5 L586.2 707.3 L581.9 709.1 L577.7 710.7 L573.3 712.1 L568.9 713.5 L564.4 714.7 L559.8 715.8 L555.2 716.8 L550.6 717.6 L545.8 718.4 L541.0 718.9 L536.2 719.4 L531.2 719.7 L526.3 719.9 L521.2 720.0 L399.0 720.0 Z';
const P_PATH = 'M399.0 348.0 L485.5 348.0 L489.1 348.0 L492.6 348.2 L496.1 348.4 L499.5 348.7 L502.9 349.0 L506.3 349.5 L509.6 350.0 L512.9 350.6 L516.1 351.3 L519.3 352.1 L522.4 352.9 L525.5 353.8 L528.5 354.8 L531.5 355.9 L534.4 357.0 L537.3 358.3 L540.2 359.6 L542.9 360.9 L545.7 362.4 L548.4 363.9 L551.0 365.5 L553.6 367.2 L556.1 368.9 L558.5 370.7 L561.0 372.6 L563.3 374.6 L565.6 376.6 L567.8 378.7 L570.0 380.8 L572.1 383.0 L574.2 385.3 L576.2 387.7 L578.1 390.1 L580.0 392.6 L581.8 395.2 L583.6 397.8 L585.3 400.5 L586.9 403.2 L588.5 406.1 L590.0 408.9 L591.4 411.9 L592.7 414.9 L594.0 418.0 L595.3 421.1 L596.4 424.3 L597.5 427.5 L598.5 430.8 L599.5 434.2 L600.3 437.6 L601.1 441.1 L601.9 444.6 L602.5 448.2 L603.1 451.9 L603.6 455.6 L604.0 459.4 L604.4 463.2 L604.6 467.1 L604.8 471.0 L605.0 475.0 L605.0 479.0 L605.0 483.0 L604.8 487.0 L604.6 490.9 L604.4 494.8 L604.0 498.6 L603.6 502.4 L603.1 506.1 L602.5 509.8 L601.9 513.4 L601.1 516.9 L600.3 520.4 L599.5 523.8 L598.5 527.2 L597.5 530.5 L596.4 533.7 L595.3 536.9 L594.0 540.0 L592.7 543.1 L591.4 546.1 L590.0 549.1 L588.5 551.9 L586.9 554.8 L585.3 557.5 L583.6 560.2 L581.8 562.8 L580.0 565.4 L578.1 567.9 L576.2 570.3 L574.2 572.7 L572.1 575.0 L570.0 577.2 L567.8 579.3 L565.6 581.4 L563.3 583.4 L561.0 585.4 L558.5 587.3 L556.1 589.1 L553.6 590.8 L551.0 592.5 L548.4 594.1 L545.7 595.6 L542.9 597.1 L540.2 598.4 L537.3 599.7 L534.4 601.0 L531.5 602.1 L528.5 603.2 L525.5 604.2 L522.4 605.1 L519.3 605.9 L516.1 606.7 L512.9 607.4 L509.6 608.0 L506.3 608.5 L502.9 609.0 L499.5 609.3 L496.1 609.6 L492.6 609.8 L489.1 610.0 L485.5 610.0 L399.0 610.0 Z M399.0 398.0 L464.5 398.0 L467.2 398.0 L469.9 398.1 L472.5 398.2 L475.1 398.4 L477.7 398.6 L480.2 398.9 L482.8 399.2 L485.2 399.6 L487.7 400.0 L490.1 400.5 L492.4 401.0 L494.8 401.6 L497.1 402.2 L499.3 402.9 L501.6 403.6 L503.7 404.4 L505.9 405.2 L508.0 406.0 L510.1 406.9 L512.1 407.8 L514.1 408.8 L516.0 409.9 L518.0 410.9 L519.8 412.0 L521.6 413.2 L523.4 414.4 L525.2 415.7 L526.9 417.0 L528.5 418.3 L530.1 419.7 L531.7 421.1 L533.2 422.5 L534.7 424.0 L536.1 425.6 L537.5 427.2 L538.8 428.8 L540.1 430.5 L541.3 432.2 L542.5 433.9 L543.6 435.7 L544.7 437.5 L545.7 439.4 L546.7 441.3 L547.6 443.2 L548.5 445.2 L549.3 447.2 L550.1 449.2 L550.8 451.3 L551.5 453.4 L552.1 455.6 L552.6 457.8 L553.1 460.0 L553.6 462.2 L553.9 464.5 L554.3 466.9 L554.5 469.2 L554.7 471.6 L554.9 474.0 L555.0 476.5 L555.0 479.0 L555.0 481.5 L554.9 484.0 L554.7 486.4 L554.5 488.8 L554.3 491.1 L553.9 493.5 L553.6 495.8 L553.1 498.0 L552.6 500.2 L552.1 502.4 L551.5 504.6 L550.8 506.7 L550.1 508.8 L549.3 510.8 L548.5 512.8 L547.6 514.8 L546.7 516.7 L545.7 518.6 L544.7 520.5 L543.6 522.3 L542.5 524.1 L541.3 525.8 L540.1 527.5 L538.8 529.2 L537.5 530.8 L536.1 532.4 L534.7 534.0 L533.2 535.5 L531.7 536.9 L530.1 538.3 L528.5 539.7 L526.9 541.0 L525.2 542.3 L523.4 543.6 L521.6 544.8 L519.8 546.0 L518.0 547.1 L516.0 548.1 L514.1 549.2 L512.1 550.2 L510.1 551.1 L508.0 552.0 L505.9 552.8 L503.7 553.6 L501.6 554.4 L499.3 555.1 L497.1 555.8 L494.8 556.4 L492.4 557.0 L490.1 557.5 L487.7 558.0 L485.2 558.4 L482.8 558.8 L480.2 559.1 L477.7 559.4 L475.1 559.6 L472.5 559.8 L469.9 559.9 L467.2 560.0 L464.5 560.0 L399.0 560.0 Z';

export const LOGO_MAROON = '#8C1D2C';
export const LOGO_ROSE = '#C9707E';

/** The still mark. */
export function Monogram({ size = 64, color = LOGO_MAROON, accent = LOGO_ROSE }: { size?: number; color?: string; accent?: string }) {
  return (
    <Svg width={size} height={size} viewBox="190 160 700 700">
      <Path d={D_PATH} fill={color} fillRule="evenodd" />
      <Path d={P_PATH} fill={accent} fillRule="evenodd" />
    </Svg>
  );
}

/**
 * The opening animation: the D rises and settles, the P slides into it, a soft light passes over,
 * then the name appears letter by letter. Loops gently while the app is getting ready.
 */
export function AnimatedMonogram({ size = 112, showName = true, style }: { size?: number; showName?: boolean; style?: StyleProp<ViewStyle> }) {
  const d = useRef(new Animated.Value(0)).current;
  const p = useRef(new Animated.Value(0)).current;
  const name = useRef(new Animated.Value(0)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    Animated.sequence([
      Animated.timing(d, { toValue: 1, duration: 650, easing: ease, useNativeDriver: true }),
      Animated.timing(p, { toValue: 1, duration: 520, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }),
      Animated.timing(name, { toValue: 1, duration: 600, easing: ease, useNativeDriver: true }),
    ]).start(() => {
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])).start();
    });
  }, [d, p, name, breathe]);
  const dStyle = {
    opacity: d,
    transform: [
      { translateY: d.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) },
      { scale: Animated.add(d.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }), breathe.interpolate({ inputRange: [0, 1], outputRange: [0, 0.03] })) },
    ],
  };
  const pStyle = {
    opacity: p,
    transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.18, 0] }) }],
  };
  const letters = 'DRESSMATE'.split('');
  return (
    <View style={[{ alignItems: 'center' }, style]} accessibilityRole="image" accessibilityLabel="Dressmate">
      <Animated.View style={[{ width: size, height: size }, dStyle]}>
        <Svg width={size} height={size} viewBox="190 160 700 700" style={{ position: 'absolute' }}>
          <Path d={D_PATH} fill={LOGO_MAROON} fillRule="evenodd" />
        </Svg>
        <Animated.View style={[{ position: 'absolute', width: size, height: size }, pStyle]}>
          <Svg width={size} height={size} viewBox="190 160 700 700">
            <Path d={P_PATH} fill={LOGO_ROSE} fillRule="evenodd" />
          </Svg>
        </Animated.View>
      </Animated.View>
      {showName ? (
        <View style={{ flexDirection: 'row', marginTop: 18 }}>
          {letters.map((ch, i) => {
            const a = name.interpolate({ inputRange: [i / letters.length * 0.7, Math.min(1, i / letters.length * 0.7 + 0.3)], outputRange: [0, 1], extrapolate: 'clamp' });
            return (
              <Animated.Text key={i} style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }], fontFamily: fonts.bodySemi, fontSize: 13, letterSpacing: 5, color: LOGO_MAROON }}>
                {ch}
              </Animated.Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
