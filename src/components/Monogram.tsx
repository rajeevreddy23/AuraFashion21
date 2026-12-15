/**
 * Dressmate's DP monogram: a bold D with a P drawn inside it (the P shares the D's upright).
 * The same shapes make the app icon, the splash and this animated version for the opening screen.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleProp, View, ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fonts } from '@/theme';

const D_PATH = 'M290 200 L500 200 L508 200 L517 200 L525 200 L534 201 L542 202 L550 203 L558 204 L566 206 L574 207 L581 209 L589 211 L597 213 L604 216 L611 218 L618 221 L625 224 L632 227 L639 230 L646 234 L652 237 L658 241 L665 245 L671 249 L677 253 L683 258 L688 262 L694 267 L699 272 L705 277 L710 282 L715 288 L720 293 L724 299 L729 305 L733 311 L738 317 L742 324 L746 330 L749 337 L753 344 L756 351 L760 358 L763 365 L766 372 L769 380 L771 388 L774 396 L776 404 L778 412 L780 420 L782 428 L784 437 L785 445 L786 454 L787 463 L788 472 L789 481 L789 491 L789 500 L790 510 L789 519 L789 529 L789 538 L788 547 L787 556 L786 565 L785 574 L784 582 L782 591 L780 599 L778 607 L776 616 L774 624 L771 631 L769 639 L766 647 L763 654 L760 661 L756 668 L753 675 L749 682 L746 689 L742 695 L738 702 L733 708 L729 714 L724 720 L720 726 L715 731 L710 737 L705 742 L699 747 L694 752 L688 757 L683 761 L677 766 L671 770 L665 774 L658 778 L652 782 L646 785 L639 789 L632 792 L625 795 L618 798 L611 801 L604 803 L597 806 L589 808 L581 810 L574 812 L566 813 L558 815 L550 816 L542 817 L534 818 L525 819 L517 819 L508 819 L500 820 L290 820 Z M399 300 L521 300 L526 300 L531 300 L536 300 L541 301 L545 301 L550 302 L555 303 L559 304 L564 305 L568 306 L573 307 L577 309 L581 310 L586 312 L590 314 L594 316 L598 318 L602 320 L606 323 L610 325 L613 328 L617 330 L620 333 L624 336 L627 339 L631 342 L634 345 L637 349 L640 352 L643 356 L646 359 L649 363 L652 367 L654 371 L657 375 L659 379 L662 384 L664 388 L666 393 L668 397 L670 402 L672 407 L674 412 L676 417 L677 422 L679 427 L680 432 L682 438 L683 443 L684 449 L685 454 L686 460 L687 466 L688 472 L688 478 L689 484 L689 490 L689 497 L689 503 L690 510 L689 516 L689 522 L689 529 L689 535 L688 541 L688 547 L687 553 L686 559 L685 565 L684 570 L683 576 L682 581 L680 587 L679 592 L677 597 L676 602 L674 607 L672 612 L670 617 L668 622 L666 626 L664 631 L662 635 L659 640 L657 644 L654 648 L652 652 L649 656 L646 660 L643 663 L640 667 L637 670 L634 674 L631 677 L627 680 L624 683 L620 686 L617 689 L613 691 L610 694 L606 696 L602 699 L598 701 L594 703 L590 705 L586 707 L581 709 L577 710 L573 712 L568 713 L564 714 L559 715 L555 716 L550 717 L545 718 L541 718 L536 719 L531 719 L526 719 L521 720 L399 720 Z';
const P_PATH = 'M399 299 L504 299 L508 299 L513 299 L517 299 L521 299 L525 300 L529 300 L533 301 L537 302 L541 302 L545 303 L549 304 L553 305 L556 306 L560 308 L564 309 L567 310 L571 312 L574 313 L577 315 L581 317 L584 319 L587 321 L590 322 L593 325 L596 327 L599 329 L602 331 L604 334 L607 336 L610 339 L612 341 L614 344 L617 347 L619 350 L621 353 L623 356 L626 359 L627 362 L629 365 L631 368 L633 372 L635 375 L636 379 L638 382 L639 386 L640 390 L642 393 L643 397 L644 401 L645 405 L646 409 L647 413 L647 418 L648 422 L648 426 L649 430 L649 435 L649 439 L650 444 L650 449 L650 453 L649 458 L649 462 L649 467 L648 471 L648 475 L647 480 L647 484 L646 488 L645 492 L644 496 L643 500 L642 504 L640 508 L639 511 L638 515 L636 518 L635 522 L633 525 L631 529 L629 532 L627 535 L626 538 L623 542 L621 545 L619 547 L617 550 L614 553 L612 556 L610 558 L607 561 L604 563 L602 566 L599 568 L596 570 L593 573 L590 575 L587 577 L584 579 L581 580 L577 582 L574 584 L571 585 L567 587 L564 588 L560 590 L556 591 L553 592 L549 593 L545 594 L541 595 L537 596 L533 596 L529 597 L525 597 L521 598 L517 598 L513 598 L508 599 L504 599 L399 599 Z M399 355 L480 355 L484 355 L487 355 L490 355 L494 355 L497 355 L500 356 L503 356 L506 356 L509 357 L512 357 L515 358 L518 359 L521 359 L524 360 L527 361 L529 362 L532 363 L535 364 L537 365 L540 366 L542 367 L545 368 L547 370 L550 371 L552 372 L554 374 L556 375 L558 377 L560 378 L562 380 L564 381 L566 383 L568 385 L570 387 L572 388 L573 390 L575 392 L576 394 L578 396 L579 398 L581 400 L582 403 L583 405 L584 407 L585 409 L586 412 L587 414 L588 416 L589 419 L590 421 L591 424 L591 426 L592 429 L592 432 L593 434 L593 437 L593 440 L593 443 L594 446 L594 449 L594 451 L593 454 L593 457 L593 460 L593 463 L592 465 L592 468 L591 471 L591 473 L590 476 L589 478 L588 481 L587 483 L586 485 L585 488 L584 490 L583 492 L582 495 L581 497 L579 499 L578 501 L576 503 L575 505 L573 507 L572 509 L570 511 L568 512 L566 514 L564 516 L562 517 L560 519 L558 521 L556 522 L554 523 L552 525 L550 526 L547 528 L545 529 L542 530 L540 531 L537 532 L535 533 L532 534 L529 535 L527 536 L524 537 L521 538 L518 538 L515 539 L512 540 L509 540 L506 541 L503 541 L500 541 L497 542 L494 542 L490 542 L487 542 L484 543 L480 543 L399 543 Z';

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
