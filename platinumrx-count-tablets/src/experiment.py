"""How many patients each side of the test needs."""
import math
def per_arm(base, lift, z_alpha=1.959964, z_power=0.841621):
    """Two-sided 5% test, 80% power, for moving a rate from base to base + lift."""
    a, b = base, base + lift; m = (a + b) / 2
    top = z_alpha * math.sqrt(2 * m * (1 - m)) + z_power * math.sqrt(a * (1 - a) + b * (1 - b))
    return math.ceil((top / lift) ** 2)
